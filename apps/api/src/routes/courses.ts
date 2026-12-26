import { and, asc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { db } from "../db/index.js";
import {
  chapters,
  courses,
  episodeProgress,
  episodeSteps,
  episodes,
  quizQuestions,
} from "../db/schema.js";
import { type AppEnv, requireAuth } from "../middleware/auth.js";
import {
  getMediaObject,
  putMediaObject,
  resolveMediaUrl,
} from "../services/r2.js";
import { translateWithMayura } from "../services/sarvam-adapters.js";
import { synthesizeSpeech } from "../services/sarvam.js";

export const courseRoutes = new Hono<AppEnv>();

/**
 * GET /api/courses
 * Lists courses with nested chapters and approved episodes.
 * If authenticated, attaches learner progress per episode.
 */
courseRoutes.get("/", requireAuth, async (c) => {
  const authUser = c.get("user");

  const allCourses = await db
    .select()
    .from(courses)
    .orderBy(asc(courses.sortOrder));
  const allChapters = await db
    .select()
    .from(chapters)
    .orderBy(asc(chapters.sortOrder));
  const approvedEpisodes = await db
    .select()
    .from(episodes)
    .where(eq(episodes.reviewStatus, "approved"))
    .orderBy(asc(episodes.sortOrder));

  const progressRows = await db
    .select()
    .from(episodeProgress)
    .where(eq(episodeProgress.learnerUserId, authUser.id));

  const progressMap = new Map(progressRows.map((p) => [p.episodeId, p]));

  const payload = allCourses.map((course) => ({
    ...course,
    chapters: allChapters
      .filter((ch) => ch.courseId === course.id)
      .map((ch) => ({
        ...ch,
        episodes: approvedEpisodes
          .filter((ep) => ep.chapterId === ch.id)
          .map((ep, idx, arr) => {
            const prog = progressMap.get(ep.id);
            const prevEp = idx > 0 ? arr[idx - 1] : null;
            const prevCompleted = prevEp
              ? progressMap.get(prevEp.id)?.status === "completed"
              : true;

            return {
              id: ep.id,
              slug: ep.slug,
              title: ep.title,
              summary: ep.summary,
              estimatedMinutes: ep.estimatedMinutes,
              language: ep.language,
              sourceRef: ep.sourceRef,
              unlocked: idx === 0 || prevCompleted || Boolean(prog),
              progress: prog
                ? {
                    status: prog.status,
                    lastStepOrder: prog.lastStepOrder,
                    xpEarned: prog.xpEarned,
                  }
                : null,
            };
          }),
      })),
  }));

  return c.json({ courses: payload });
});

/**
 * GET /api/courses/episodes/:id
 * Returns full approved episode payload: metadata, synced steps, and quiz questions.
 */
courseRoutes.get("/episodes/:id", requireAuth, async (c) => {
  const authUser = c.get("user");
  const episodeId = c.req.param("id");
  if (!episodeId) {
    return c.json({ error: "Missing episode id" }, 400);
  }
  const targetLang = c.req.query("lang");

  const [episode] = await db
    .select()
    .from(episodes)
    .where(
      and(eq(episodes.id, episodeId), eq(episodes.reviewStatus, "approved")),
    );

  if (!episode) {
    return c.json({ error: "Published episode not found" }, 404);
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

  const [progress] = await db
    .select()
    .from(episodeProgress)
    .where(
      and(
        eq(episodeProgress.learnerUserId, authUser.id),
        eq(episodeProgress.episodeId, episode.id),
      ),
    );

  const translatedSteps = await Promise.all(
    steps.map(async (s) => {
      let narrationText = s.narrationText;
      let simplerText = s.simplerText;
      let audioKey = s.audioR2Key;
      let captions = s.captionsJson;

      if (targetLang && targetLang !== s.language) {
        const [nRes, simRes] = await Promise.all([
          translateWithMayura({
            text: s.narrationText,
            sourceLanguage: s.language,
            targetLanguage: targetLang,
            usageContext: {
              feature: "playback.translate",
              userId: authUser.id,
              episodeId: episode.id,
              details: `${episode.slug} (${targetLang})`,
            },
          }),
          translateWithMayura({
            text: s.simplerText,
            sourceLanguage: s.language,
            targetLanguage: targetLang,
            usageContext: {
              feature: "playback.translate",
              userId: authUser.id,
              episodeId: episode.id,
              details: `${episode.slug} (${targetLang})`,
            },
          }),
        ]);
        narrationText = nRes.translatedText;
        simplerText = simRes.translatedText;
        captions = [{ startMs: 0, endMs: s.durationMs, text: narrationText }];

        const regionalKey = `episodes/${episode.slug}/step-${s.stepOrder}-${targetLang}.wav`;
        const cached = await getMediaObject(regionalKey);
        if (cached) {
          audioKey = regionalKey;
        } else {
          const tts = await synthesizeSpeech({
            text: narrationText,
            language: targetLang,
            speaker: "guru",
            usageContext: {
              feature: "playback.regional_tts",
              userId: authUser.id,
              episodeId: episode.id,
              details: `${episode.slug} step ${s.stepOrder} (${targetLang})`,
            },
          });
          const stored = await putMediaObject(
            regionalKey,
            tts.audioBuffer,
            tts.contentType,
          );
          audioKey = stored.key;
        }
      }

      return {
        id: s.id,
        stepOrder: s.stepOrder,
        stage: s.stage,
        title: s.title,
        narrationText,
        simplerText,
        captions,
        whiteboardBlocks: s.whiteboardJson,
        audioUrl: resolveMediaUrl(audioKey),
        durationMs: s.durationMs,
        language: targetLang ?? s.language,
        sourceRef: s.sourceRef,
      };
    }),
  );

  return c.json({
    episode: {
      ...episode,
      language: targetLang ?? episode.language,
      steps: translatedSteps,
      quizQuestions: questions.map((q) => ({
        id: q.id,
        prompt: q.prompt,
        options: q.optionsJson,
        hint: q.hint,
      })),
      progress: progress ?? null,
    },
  });
});
