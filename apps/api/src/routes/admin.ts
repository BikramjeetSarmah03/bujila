import { GenerateEpisodeInputSchema, ReviewStatusSchema } from "@bujila/shared";
import { zValidator } from "@hono/zod-validator";
import { asc, count, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db/index.js";
import {
  chapters,
  courses,
  episodeProgress,
  episodeSteps,
  episodes,
  learnerProfiles,
  mistakeReports,
  quizQuestions,
} from "../db/schema.js";
import { type AppEnv, requireReviewer } from "../middleware/auth.js";
import { generateEpisodePipeline } from "../services/agents.js";
import { resolveMediaUrl } from "../services/r2.js";

export const adminRoutes = new Hono<AppEnv>();

adminRoutes.use("*", requireReviewer);

/**
 * GET /api/admin/overview
 * Summary metrics for the Admin Content Review & Ops Dashboard.
 */
adminRoutes.get("/overview", async (c) => {
  const [epTotal] = await db.select({ value: count() }).from(episodes);
  const [epApproved] = await db
    .select({ value: count() })
    .from(episodes)
    .where(eq(episodes.reviewStatus, "approved"));
  const [epReview] = await db
    .select({ value: count() })
    .from(episodes)
    .where(eq(episodes.reviewStatus, "in_review"));
  const [openReports] = await db
    .select({ value: count() })
    .from(mistakeReports)
    .where(eq(mistakeReports.status, "open"));
  const [learnersCount] = await db
    .select({ value: count() })
    .from(learnerProfiles);
  const [completionsCount] = await db
    .select({ value: count() })
    .from(episodeProgress)
    .where(eq(episodeProgress.status, "completed"));

  return c.json({
    stats: {
      totalEpisodes: epTotal?.value ?? 0,
      approvedEpisodes: epApproved?.value ?? 0,
      pendingReviewEpisodes: epReview?.value ?? 0,
      openReports: openReports?.value ?? 0,
      totalLearners: learnersCount?.value ?? 0,
      completedEpisodes: completionsCount?.value ?? 0,
    },
  });
});

/**
 * GET /api/admin/episodes
 * Lists all episodes (draft, in_review, approved, rejected) with chapter/course context.
 */
adminRoutes.get("/episodes", async (c) => {
  const allCourses = await db
    .select()
    .from(courses)
    .orderBy(asc(courses.sortOrder));
  const allChapters = await db
    .select()
    .from(chapters)
    .orderBy(asc(chapters.sortOrder));
  const allEpisodes = await db
    .select()
    .from(episodes)
    .orderBy(desc(episodes.updatedAt));

  const courseMap = new Map(allCourses.map((co) => [co.id, co]));
  const chapterMap = new Map(allChapters.map((ch) => [ch.id, ch]));

  return c.json({
    chapters: allChapters.map((ch) => ({
      id: ch.id,
      title: ch.title,
      courseTitle: courseMap.get(ch.courseId)?.title ?? "Science",
    })),
    episodes: allEpisodes.map((ep) => {
      const ch = chapterMap.get(ep.chapterId);
      const co = ch ? courseMap.get(ch.courseId) : undefined;
      return {
        ...ep,
        chapterTitle: ch?.title ?? "",
        courseTitle: co?.title ?? "",
      };
    }),
  });
});

/**
 * GET /api/admin/episodes/:id
 * Full episode inspection: steps, whiteboard blocks, audio URLs, sources, and quiz.
 */
adminRoutes.get("/episodes/:id", async (c) => {
  const episodeId = c.req.param("id");
  const [episode] = await db
    .select()
    .from(episodes)
    .where(eq(episodes.id, episodeId));

  if (!episode) {
    return c.json({ error: "Episode not found" }, 404);
  }

  const steps = await db
    .select()
    .from(episodeSteps)
    .where(eq(episodeSteps.episodeId, episode.id))
    .orderBy(asc(episodeSteps.stepOrder));

  const questions = await db
    .select()
    .from(quizQuestions)
    .where(eq(quizQuestions.episodeId, episode.id))
    .orderBy(asc(quizQuestions.sortOrder));

  return c.json({
    episode: {
      ...episode,
      steps: steps.map((s) => ({
        ...s,
        captions: s.captionsJson,
        whiteboardBlocks: s.whiteboardJson,
        audioUrl: resolveMediaUrl(s.audioR2Key),
      })),
      quizQuestions: questions,
    },
  });
});

/**
 * PATCH /api/admin/episodes/:id/review
 * Approves, rejects, or moves an episode to review.
 */
adminRoutes.patch(
  "/episodes/:id/review",
  zValidator(
    "json",
    z.object({
      reviewStatus: ReviewStatusSchema,
      reviewerNotes: z.string().max(1000).optional(),
    }),
  ),
  async (c) => {
    const authUser = c.get("user");
    const episodeId = c.req.param("id");
    const { reviewStatus, reviewerNotes } = c.req.valid("json");

    const [updated] = await db
      .update(episodes)
      .set({
        reviewStatus,
        reviewerNotes: reviewerNotes ?? null,
        reviewedBy: authUser.email,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(episodes.id, episodeId))
      .returning();

    if (!updated) {
      return c.json({ error: "Episode not found" }, 404);
    }

    return c.json({ episode: updated });
  },
);

/**
 * POST /api/admin/episodes/generate
 * Runs Planner + Bujila + Animator + Sleuth + R2 TTS pipeline to create an in_review episode.
 */
adminRoutes.post(
  "/episodes/generate",
  zValidator("json", GenerateEpisodeInputSchema),
  async (c) => {
    const input = c.req.valid("json");
    const generated = await generateEpisodePipeline({
      title: input.title,
      topic: input.topic,
      classGrade: input.classGrade,
      language: input.language,
      sourceRef: input.sourceRef,
    });

    const slug =
      input.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") +
      "-" +
      Date.now().toString(36);

    const [created] = await db
      .insert(episodes)
      .values({
        chapterId: input.chapterId,
        slug,
        title: input.title,
        summary: generated.summary,
        storyHook: generated.storyHook,
        pipPrompt: generated.pipPrompt,
        pipRubricKeywords: generated.pipRubricKeywords,
        drawPrompt: generated.drawPrompt,
        drawExpectedLabels: generated.drawExpectedLabels,
        recapBullets: generated.recapBullets,
        language: input.language,
        sourceRef: input.sourceRef,
        reviewStatus: "in_review",
      })
      .returning();

    await db.insert(episodeSteps).values(
      generated.steps.map((s) => ({
        episodeId: created.id,
        stepOrder: s.stepOrder,
        stage: s.stage,
        title: s.title,
        narrationText: s.narrationText,
        simplerText: s.simplerText,
        captionsJson: s.captions,
        whiteboardJson: s.whiteboardBlocks,
        audioR2Key: s.audioR2Key,
        durationMs: s.durationMs,
        language: input.language,
        sourceRef: input.sourceRef,
      })),
    );

    return c.json({ episode: created }, 201);
  },
);

/**
 * GET /api/admin/reports
 * Lists learner mistake & safety reports.
 */
adminRoutes.get("/reports", async (c) => {
  const reports = await db
    .select()
    .from(mistakeReports)
    .orderBy(desc(mistakeReports.createdAt));

  return c.json({ reports });
});

/**
 * PATCH /api/admin/reports/:id
 * Resolves or dismisses a mistake report.
 */
adminRoutes.patch(
  "/reports/:id",
  zValidator(
    "json",
    z.object({
      status: z.enum(["open", "resolved", "dismissed"]),
      resolutionNotes: z.string().max(1000).optional(),
    }),
  ),
  async (c) => {
    const authUser = c.get("user");
    const reportId = c.req.param("id");
    const { status, resolutionNotes } = c.req.valid("json");

    const [updated] = await db
      .update(mistakeReports)
      .set({
        status,
        resolutionNotes: resolutionNotes ?? null,
        reviewedBy: authUser.email,
        resolvedAt: status === "open" ? null : new Date(),
      })
      .where(eq(mistakeReports.id, reportId))
      .returning();

    if (!updated) {
      return c.json({ error: "Report not found" }, 404);
    }

    return c.json({ report: updated });
  },
);
