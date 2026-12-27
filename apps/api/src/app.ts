import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { auth } from "./auth.js";
import { env } from "./env.js";
import { adminRoutes } from "./routes/admin.js";
import { courseRoutes } from "./routes/courses.js";
import { learnerRoutes } from "./routes/learner.js";
import { playbackRoutes } from "./routes/playback.js";
import { studioRoutes } from "./routes/studio.js";
import { getMediaObject } from "./services/r2.js";

export const app = new Hono();

app.use("*", logger());
app.use(
  "*",
  cors({
    origin: (origin) => {
      const allowed = env.CORS_ORIGINS.split(",").map((s) => s.trim());
      if (!origin || allowed.includes(origin)) return origin ?? "*";
      return allowed[0] ?? "*";
    },
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    credentials: true,
  }),
);

app.get("/health", (c) =>
  c.json({
    ok: true,
    service: "bujila-api",
    timestamp: new Date().toISOString(),
  }),
);

// Better Auth handler (Phone OTP, Google OAuth, Email/Password, Sessions)
app.on(["POST", "GET"], "/api/auth/*", (c) => {
  return auth.handler(c.req.raw);
});

// Cloudflare R2 / Local Media Proxy
app.get("/media/*", async (c) => {
  const key = c.req.path.replace(/^\/media\//, "");
  if (!key || key.includes("..")) {
    return c.json({ error: "Invalid media key" }, 400);
  }
  const obj = await getMediaObject(key);
  if (!obj) {
    return c.json({ error: "Media not found" }, 404);
  }
  const totalLength = obj.body.byteLength;
  const rangeHeader = c.req.header("range");

  if (rangeHeader) {
    const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
    if (match) {
      const start = Number(match[1]);
      const end = match[2] ? Math.min(Number(match[2]), totalLength - 1) : totalLength - 1;
      const chunk = obj.body.subarray(start, end + 1);
      return new Response(new Uint8Array(chunk), {
        status: 206,
        headers: {
          "Content-Type": obj.contentType,
          "Content-Length": String(chunk.byteLength),
          "Content-Range": `bytes ${start}-${end}/${totalLength}`,
          "Accept-Ranges": "bytes",
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    }
  }

  return new Response(new Uint8Array(obj.body), {
    status: 200,
    headers: {
      "Content-Type": obj.contentType,
      "Content-Length": String(totalLength),
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
});

// Domain API Routes
app.route("/api/learner", learnerRoutes);
app.route("/api/courses", courseRoutes);
app.route("/api/playback", playbackRoutes);
app.route("/api/studio", studioRoutes);
app.route("/api/admin", adminRoutes);

app.notFound((c) => c.json({ error: "Not Found" }, 404));
app.onError((err, c) => {
  console.error("[API Error]", err);
  return c.json({ error: "Internal Server Error" }, 500);
});
