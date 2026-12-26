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
  stepTranslations,
} from "../db/schema.js";
import { type AppEnv, requireAuth } from "../middleware/auth.js";
import {
  getMediaObject,
  putMediaObject,
  resolveMediaUrl,
} from "../services/r2.js";
import {
  translateWithMayura,
  transliterateToRoman,
} from "../services/sarvam-adapters.js";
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
  const legacyLang = c.req.query("lang");
  const textLang = c.req.query("textLang") || legacyLang;
  const voiceLang = c.req.query("voiceLang") || legacyLang;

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

  async function getOrCreateStepTranslation(
    s: (typeof steps)[number],
    lang: string,
  ) {
    const [cached] = await db
      .select()
      .from(stepTranslations)
      .where(
        and(
          eq(stepTranslations.stepId, s.id),
          eq(stepTranslations.language, lang),
        ),
      );
    if (cached) {
      return {
        narrationText: cached.narrationText,
        simplerText: cached.simplerText,
        romanizedText: cached.romanizedText,
      };
    }

    const [nRes, simRes] = await Promise.all([
      translateWithMayura({
        text: s.narrationText,
        sourceLanguage: s.language,
        targetLanguage: lang,
        usageContext: {
          feature: "playback.translate",
          userId: authUser.id,
          episodeId: episode.id,
          details: `${episode.slug} text (${lang})`,
        },
      }),
      translateWithMayura({
        text: s.simplerText,
        sourceLanguage: s.language,
        targetLanguage: lang,
        usageContext: {
          feature: "playback.translate",
          userId: authUser.id,
          episodeId: episode.id,
          details: `${episode.slug} simpler (${lang})`,
        },
      }),
    ]);

    const romanized = await transliterateToRoman({
      text: nRes.translatedText,
      sourceLanguage: lang,
      usageContext: {
        feature: "playback.transliterate",
        userId: authUser.id,
        episodeId: episode.id,
        details: `${episode.slug} (${lang})`,
      },
    });

    await db
      .insert(stepTranslations)
      .values({
        stepId: s.id,
        language: lang,
        narrationText: nRes.translatedText,
        simplerText: simRes.translatedText,
        romanizedText: romanized,
      })
      .onConflictDoNothing();

    return {
      narrationText: nRes.translatedText,
      simplerText: simRes.translatedText,
      romanizedText: romanized,
    };
  }

  const translatedSteps = await Promise.all(
    steps.map(async (s) => {
      let narrationText = s.narrationText;
      let simplerText = s.simplerText;
      let audioKey = s.audioR2Key;
      let captions = s.captionsJson;
      let romanizedText: string | null = null;
      const englishText = s.language.startsWith("en") ? s.narrationText : null;

      if (textLang && textLang !== s.language) {
        const tr = await getOrCreateStepTranslation(s, textLang);
        narrationText = tr.narrationText;
        simplerText = tr.simplerText;
        romanizedText = tr.romanizedText;
        captions = [{ startMs: 0, endMs: s.durationMs, text: narrationText }];
      }

      if (voiceLang && voiceLang !== s.language) {
        const regionalKey = `episodes/${episode.slug}/step-${s.stepOrder}-${voiceLang}.wav`;
        const cachedAudio = await getMediaObject(regionalKey);
        if (cachedAudio) {
          audioKey = regionalKey;
        } else {
          const voiceText =
            voiceLang === textLang
              ? narrationText
              : (await getOrCreateStepTranslation(s, voiceLang)).narrationText;

          const tts = await synthesizeSpeech({
            text: voiceText,
            language: voiceLang,
            speaker: "guru",
            usageContext: {
              feature: "playback.regional_tts",
              userId: authUser.id,
              episodeId: episode.id,
              details: `${episode.slug} step ${s.stepOrder} (${voiceLang})`,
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
        romanizedText,
        englishText,
        captions,
        whiteboardBlocks: s.whiteboardJson,
        audioUrl: resolveMediaUrl(audioKey),
        durationMs: s.durationMs,
        language: voiceLang ?? textLang ?? s.language,
        sourceRef: s.sourceRef,
      };
    }),
  );

  return c.json({
    episode: {
      ...episode,
      language: voiceLang ?? textLang ?? episode.language,
      textLanguage: textLang ?? episode.language,
      voiceLanguage: voiceLang ?? episode.language,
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
