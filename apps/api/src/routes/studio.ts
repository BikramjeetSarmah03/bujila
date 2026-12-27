import {
  DocumentIngestSchema,
  DoubtRequestSchema,
  ExplainModeSchema,
  PresentationRequestSchema,
} from "@bujila/shared";
import { zValidator } from "@hono/zod-validator";
import { and, eq } from "drizzle-orm";
import { Hono } from "hono";
import { stream } from "hono/streaming";
import { z } from "zod";
import { db } from "../db/index.js";
import { studyPresentations } from "../db/schema.js";
import { type AppEnv, requireAuth } from "../middleware/auth.js";
import {
  explainStudyPage,
  generateGraphSpec,
  generatePresentationDeck,
  getStudyDocument,
  ingestStudyDocument,
  listPresentationsForUser,
  listStudyDocuments,
  narratePresentationSlide,
  solveRegionalDoubt,
} from "../services/cookbook-services.js";

export const studioRoutes = new Hono<AppEnv>();

studioRoutes.use("*", requireAuth);

studioRoutes.post(
  "/documents/ingest",
  zValidator("json", DocumentIngestSchema),
  async (c) => {
    const user = c.get("user");
    return c.json(
      await ingestStudyDocument(c.req.valid("json"), user.id, {
        feature: "studio.document.ingest",
        userId: user.id,
      }),
      201,
    );
  },
);
studioRoutes.get("/documents", async (c) =>
  c.json(await listStudyDocuments(c.get("user").id)),
);
studioRoutes.get("/documents/:id", async (c) => {
  const document = await getStudyDocument(c.req.param("id"), c.get("user").id);
  return document
    ? c.json(document)
    : c.json({ error: "Document not found" }, 404);
});
studioRoutes.post(
  "/documents/:id/pages/:pageNumber/explain",
  zValidator(
    "json",
    z.object({
      mode: ExplainModeSchema,
      language: z.string().default("en-IN"),
      speaker: z.enum(["advait", "suhani"]).default("advait"),
    }),
  ),
  async (c) => {
    const user = c.get("user");
    const pageNumber = Number(c.req.param("pageNumber"));
    if (!Number.isInteger(pageNumber) || pageNumber < 1)
      return c.json({ error: "Invalid page number" }, 400);
    const input = c.req.valid("json");
    const result = await explainStudyPage({
      documentId: c.req.param("id"),
      pageNumber,
      userId: user.id,
      ...input,
      usageContext: {
        feature: "studio.document.explain",
        userId: user.id,
        details: `${c.req.param("id")}:${pageNumber}:${input.mode}`,
      },
    });
    return result
      ? c.json(result)
      : c.json({ error: "Document page not found" }, 404);
  },
);

studioRoutes.post(
  "/doubt",
  zValidator("json", DoubtRequestSchema),
  async (c) => {
    const user = c.get("user");
    const input = c.req.valid("json");
    const result = await solveRegionalDoubt(input, {
      feature: "studio.doubt",
      userId: user.id,
      details: input.language,
    });
    return c.json(result);
  },
);

studioRoutes.post(
  "/graph-stream",
  zValidator(
    "json",
    z.object({
      prompt: z.string().min(3).max(800),
      language: z.string().optional(),
    }),
  ),
  async (c) => {
    const user = c.get("user");
    const input = c.req.valid("json");
    c.header("Content-Type", "application/x-ndjson; charset=utf-8");
    c.header("Cache-Control", "no-cache");

    return stream(c, async (s) => {
      const writeEvent = async (payload: unknown) => {
        await s.write(`${JSON.stringify(payload)}\n`);
      };
      await writeEvent({
        type: "status",
        message: "Analyzing chart request & script...",
      });
      await writeEvent({
        type: "status",
        message: "Generating chart data with Sarvam 105B...",
      });
      const result = await generateGraphSpec({
        prompt: input.prompt,
        language: input.language,
        usageContext: {
          feature: "studio.graph_stream",
          userId: user.id,
          details: input.prompt.slice(0, 60),
        },
      });
      await writeEvent({ type: "status", message: "Rendering SVG chart..." });
      await writeEvent({ type: "result", data: result });
    });
  },
);

studioRoutes.post(
  "/presentations",
  zValidator("json", PresentationRequestSchema),
  async (c) => {
    const user = c.get("user");
    const input = c.req.valid("json");
    const deck = await generatePresentationDeck(input, user.id);
    return c.json(deck);
  },
);

studioRoutes.post(
  "/presentations/stream",
  zValidator("json", PresentationRequestSchema),
  async (c) => {
    const user = c.get("user");
    const input = c.req.valid("json");
    c.header("Content-Type", "application/x-ndjson; charset=utf-8");
    c.header("Cache-Control", "no-cache");

    return stream(c, async (s) => {
      const writeEvent = async (payload: unknown) => {
        await s.write(`${JSON.stringify(payload)}\n`);
      };
      const deck = await generatePresentationDeck(input, user.id, (msg) => {
        void writeEvent({ type: "status", message: msg });
      });
      await writeEvent({ type: "result", data: deck });
    });
  },
);

studioRoutes.get("/presentations", async (c) => {
  const user = c.get("user");
  const decks = await listPresentationsForUser(user.id);
  return c.json({ presentations: decks });
});

studioRoutes.get("/presentations/:id", async (c) => {
  const user = c.get("user");
  const id = c.req.param("id");
  const [deck] = await db
    .select()
    .from(studyPresentations)
    .where(
      and(
        eq(studyPresentations.id, id),
        eq(studyPresentations.userId, user.id),
      ),
    );
  if (!deck) return c.json({ error: "Not found" }, 404);
  return c.json(deck);
});

studioRoutes.post(
  "/presentations/:id/narrate",
  zValidator("json", z.object({ slideIndex: z.number().int().min(0) })),
  async (c) => {
    const user = c.get("user");
    const deckId = c.req.param("id");
    const { slideIndex } = c.req.valid("json");
    const result = await narratePresentationSlide({
      deckId,
      slideIndex,
      userId: user.id,
    });
    return c.json(result);
  },
);

studioRoutes.post(
  "/graph",
  zValidator(
    "json",
    z.object({
      prompt: z.string().min(3).max(800),
      language: z.string().optional(),
    }),
  ),
  async (c) => {
    const user = c.get("user");
    const input = c.req.valid("json");
    const result = await generateGraphSpec({
      prompt: input.prompt,
      language: input.language,
      usageContext: {
        feature: "studio.graph",
        userId: user.id,
        details: input.prompt.slice(0, 60),
      },
    });
    return c.json(result);
  },
);

studioRoutes.post(
  "/graph-stream",
  zValidator(
    "json",
    z.object({
      prompt: z.string().min(3).max(800),
      language: z.string().optional(),
    }),
  ),
  async (c) => {
    const user = c.get("user");
    const input = c.req.valid("json");
    c.header("Content-Type", "application/x-ndjson; charset=utf-8");
    c.header("Cache-Control", "no-cache");

    return stream(c, async (s) => {
      const writeEvent = async (payload: unknown) => {
        await s.write(`${JSON.stringify(payload)}\n`);
      };
      await writeEvent({
        type: "status",
        message: "Analyzing chart request & script...",
      });
      await writeEvent({
        type: "status",
        message: "Generating chart data with Sarvam 105B...",
      });
      const result = await generateGraphSpec({
        prompt: input.prompt,
        language: input.language,
        usageContext: {
          feature: "studio.graph_stream",
          userId: user.id,
          details: input.prompt.slice(0, 60),
        },
      });
      await writeEvent({ type: "status", message: "Rendering SVG chart..." });
      await writeEvent({ type: "result", data: result });
    });
  },
);

studioRoutes.post(
  "/presentations",
  zValidator("json", PresentationRequestSchema),
  async (c) => {
    const user = c.get("user");
    const input = c.req.valid("json");
    const deck = await generatePresentationDeck(input, user.id);
    return c.json(deck);
  },
);

studioRoutes.post(
  "/presentations/stream",
  zValidator("json", PresentationRequestSchema),
  async (c) => {
    const user = c.get("user");
    const input = c.req.valid("json");
    c.header("Content-Type", "application/x-ndjson; charset=utf-8");
    c.header("Cache-Control", "no-cache");

    return stream(c, async (s) => {
      const writeEvent = async (payload: unknown) => {
        await s.write(`${JSON.stringify(payload)}\n`);
      };
      const deck = await generatePresentationDeck(input, user.id, (msg) => {
        void writeEvent({ type: "status", message: msg });
      });
      await writeEvent({ type: "result", data: deck });
    });
  },
);

studioRoutes.get("/presentations", async (c) => {
  const user = c.get("user");
  const decks = await listPresentationsForUser(user.id);
  return c.json({ presentations: decks });
});

studioRoutes.get("/presentations/:id", async (c) => {
  const user = c.get("user");
  const id = c.req.param("id");
  const [deck] = await db
    .select()
    .from(studyPresentations)
    .where(
      and(
        eq(studyPresentations.id, id),
        eq(studyPresentations.userId, user.id),
      ),
    );
  if (!deck) return c.json({ error: "Not found" }, 404);
  return c.json(deck);
});

studioRoutes.post(
  "/presentations/:id/narrate",
  zValidator("json", z.object({ slideIndex: z.number().int().min(0) })),
  async (c) => {
    const user = c.get("user");
    const deckId = c.req.param("id");
    const { slideIndex } = c.req.valid("json");
    const result = await narratePresentationSlide({
      deckId,
      slideIndex,
      userId: user.id,
    });
    return c.json(result);
  },
);
