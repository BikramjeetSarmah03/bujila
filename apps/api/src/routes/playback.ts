import {
  LearnerDrawingRequestSchema,
  MistakeReportInputSchema,
  QuizSubmissionSchema,
  RaiseHandRequestSchema,
  TeachPipRequestSchema,
} from "@bujila/shared";
import { zValidator } from "@hono/zod-validator";
import { and, asc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db/index.js";
import {
  dailyMissions,
  doubtLogs,
  episodeProgress,
  episodeSteps,
  episodes,
  learnerProfiles,
  mistakeReports,
  quizQuestions,
  savedNotes,
  teachPipSessions,
} from "../db/schema.js";
import { type AppEnv, requireAuth } from "../middleware/auth.js";
import {
  answerRaiseHandDoubt,
  evaluateLearnerDrawing,
  evaluateTeachPip,
} from "../services/agents.js";
import { transcribeSpeech } from "../services/sarvam.js";
import {
  dictateLongExplanation,
  parseDocumentWithSarvamVision,
} from "../services/sarvam-adapters.js";

export const playbackRoutes = new Hono<AppEnv>();

playbackRoutes.use("*", requireAuth);

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

async function advanceMission(userId: string, code: string) {
  const today = todayStr();
  const [mission] = await db
    .select()
    .from(dailyMissions)
    .where(
      and(
        eq(dailyMissions.learnerUserId, userId),
        eq(dailyMissions.missionDate, today),
        eq(dailyMissions.code, code),
      ),
    );

  if (!mission || mission.completed) return;

  const nextCount = mission.currentCount + 1;
  const completed = nextCount >= mission.targetCount;
  await db
    .update(dailyMissions)
    .set({ currentCount: nextCount, completed })
    .where(eq(dailyMissions.id, mission.id));

  if (completed) {
    const [profile] = await db
      .select()
      .from(learnerProfiles)
      .where(eq(learnerProfiles.userId, userId));
    if (profile) {
      await db
        .update(learnerProfiles)
        .set({ xp: profile.xp + mission.xpReward, updatedAt: new Date() })
        .where(eq(learnerProfiles.id, profile.id));
    }
  }
}

/**
 * POST /api/playback/checkpoint
 * Saves exact step & timestamp so learners resume where they paused.
 */
playbackRoutes.post(
  "/checkpoint",
  zValidator(
    "json",
    z.object({
      episodeId: z.string().uuid(),
      lastStepOrder: z.number().int().min(0),
      pausedAtMs: z.number().int().min(0),
    }),
  ),
  async (c) => {
    const authUser = c.get("user");
    const { episodeId, lastStepOrder, pausedAtMs } = c.req.valid("json");

    const [existing] = await db
      .select()
      .from(episodeProgress)
      .where(
        and(
          eq(episodeProgress.learnerUserId, authUser.id),
          eq(episodeProgress.episodeId, episodeId),
        ),
      );

    if (existing) {
      const [updated] = await db
        .update(episodeProgress)
        .set({
          lastStepOrder,
          pausedAtMs,
          updatedAt: new Date(),
        })
        .where(eq(episodeProgress.id, existing.id))
        .returning();
      return c.json({ progress: updated });
    }

    const [created] = await db
      .insert(episodeProgress)
      .values({
        learnerUserId: authUser.id,
        episodeId,
        lastStepOrder,
        pausedAtMs,
        status: "in_progress",
      })
      .returning();

    return c.json({ progress: created });
  },
);

/**
 * POST /api/playback/raise-hand
 * Pauses the lesson, answers the learner's doubt via Guru + Sarvam TTS,
 * and returns the exact resumeAtMs.
 */
playbackRoutes.post(
  "/raise-hand",
  zValidator("json", RaiseHandRequestSchema),
  async (c) => {
    const authUser = c.get("user");
    const input = c.req.valid("json");
    const started = Date.now();

    const [episode] = await db
      .select()
      .from(episodes)
      .where(eq(episodes.id, input.episodeId));

    if (!episode) {
      return c.json({ error: "Episode not found" }, 404);
    }

    const steps = await db
      .select()
      .from(episodeSteps)
      .where(eq(episodeSteps.episodeId, episode.id))
      .orderBy(asc(episodeSteps.stepOrder));

    const currentStep =
      steps.find((s) => s.stepOrder === input.stepOrder) ?? steps[0];

    const result = await answerRaiseHandDoubt({
      episodeTitle: episode.title,
      stepTitle: currentStep?.title ?? episode.title,
      stepNarration: currentStep?.narrationText ?? episode.summary,
      sourceRef: currentStep?.sourceRef ?? episode.sourceRef,
      questionText: input.questionText,
      language: input.language,
      explainSimpler: input.explainSimpler,
    });

    const latencyMs = Date.now() - started;

    await db.insert(doubtLogs).values({
      learnerUserId: authUser.id,
      episodeId: episode.id,
      stepOrder: input.stepOrder,
      questionText: input.questionText,
      answerText: result.answerText,
      uncertain: result.uncertain,
      latencyMs,
    });

    await advanceMission(authUser.id, "ask_doubt");

    return c.json({
      ...result,
      latencyMs,
      resumeAtMs: input.pausedAtMs,
    });
  },
);

/**
 * POST /api/playback/transcribe
 * Transcribes voice audio using Sarvam STT without storing raw voice audio.
 */
playbackRoutes.post("/transcribe", async (c) => {
  const formData = await c.req.formData();
  const file = formData.get("audio");
  const language = String(formData.get("language") ?? "en-IN");

  if (!(file instanceof File)) {
    return c.json({ error: "Missing 'audio' file field" }, 400);
  }

  const arrayBuffer = await file.arrayBuffer();
  const result = await transcribeSpeech({
    audioBuffer: Buffer.from(arrayBuffer),
    mimeType: file.type || "audio/wav",
    language,
  });

  // Note: raw audio buffer is discarded immediately after transcription (DPDP privacy rule).
  return c.json(result);
});

/**
 * POST /api/playback/teach-pip
 * Core differentiator: evaluates learner's explanation to confused classmate Pip.
 */
playbackRoutes.post(
  "/teach-pip",
  zValidator("json", TeachPipRequestSchema),
  async (c) => {
    const authUser = c.get("user");
    const input = c.req.valid("json");

    const [episode] = await db
      .select()
      .from(episodes)
      .where(eq(episodes.id, input.episodeId));

    if (!episode) {
      return c.json({ error: "Episode not found" }, 404);
    }

    const result = await evaluateTeachPip({
      episodeTitle: episode.title,
      pipPrompt: episode.pipPrompt,
      rubricKeywords: episode.pipRubricKeywords,
      explanationText: input.explanationText,
      language: input.language,
    });

    await db.insert(teachPipSessions).values({
      learnerUserId: authUser.id,
      episodeId: episode.id,
      explanationText: input.explanationText,
      score: result.score,
      passed: result.passed,
      pipReply: result.pipReply,
      coveredConcepts: result.coveredConcepts,
      missingConcepts: result.missingConcepts,
    });

    await db
      .insert(episodeProgress)
      .values({
        learnerUserId: authUser.id,
        episodeId: episode.id,
        teachPipScore: result.score,
        status: "in_progress",
      })
      .onConflictDoUpdate({
        target: [episodeProgress.learnerUserId, episodeProgress.episodeId],
        set: {
          teachPipScore: result.score,
          updatedAt: new Date(),
        },
      });

    if (result.passed) {
      await advanceMission(authUser.id, "teach_pip");
    }

    return c.json(result);
  },
);

/**
 * POST /api/playback/draw-feedback
 * Evaluates learner's whiteboard sketch.
 */
playbackRoutes.post(
  "/draw-feedback",
  zValidator("json", LearnerDrawingRequestSchema),
  async (c) => {
    const input = c.req.valid("json");

    const [episode] = await db
      .select()
      .from(episodes)
      .where(eq(episodes.id, input.episodeId));

    if (!episode) {
      return c.json({ error: "Episode not found" }, 404);
    }

    const feedback = evaluateLearnerDrawing({
      strokeCount: input.strokeCount,
      labelsUsed: input.labelsUsed,
      expectedLabels: episode.drawExpectedLabels,
    });

    return c.json(feedback);
  },
);

/**
 * POST /api/playback/quiz-submit
 * Grades quiz, saves recap notes, awards XP, updates daily streak & missions.
 */
playbackRoutes.post(
  "/quiz-submit",
  zValidator("json", QuizSubmissionSchema),
  async (c) => {
    const authUser = c.get("user");
    const input = c.req.valid("json");

    const [episode] = await db
      .select()
      .from(episodes)
      .where(eq(episodes.id, input.episodeId));

    if (!episode) {
      return c.json({ error: "Episode not found" }, 404);
    }

    const questions = await db
      .select()
      .from(quizQuestions)
      .where(eq(quizQuestions.episodeId, episode.id));

    const qMap = new Map(questions.map((q) => [q.id, q]));

    let correctCount = 0;
    const results = input.answers.map((ans) => {
      const q = qMap.get(ans.questionId);
      if (!q) {
        return {
          questionId: ans.questionId,
          correct: false,
          correctIndex: 0,
          explanation: "Question not found.",
        };
      }
      const correct = ans.selectedIndex === q.correctIndex;
      if (correct) correctCount += 1;
      return {
        questionId: q.id,
        correct,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
      };
    });

    const total = Math.max(1, questions.length);
    const quizScore = Math.round((correctCount / total) * 100);
    const xpEarned = 50 + correctCount * 15;

    await db
      .insert(episodeProgress)
      .values({
        learnerUserId: authUser.id,
        episodeId: episode.id,
        status: "completed",
        quizScore,
        xpEarned,
        completedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [episodeProgress.learnerUserId, episodeProgress.episodeId],
        set: {
          status: "completed",
          quizScore,
          xpEarned,
          completedAt: new Date(),
          updatedAt: new Date(),
        },
      });

    // Save episode recap notes if not already saved
    const existingNotes = await db
      .select()
      .from(savedNotes)
      .where(
        and(
          eq(savedNotes.learnerUserId, authUser.id),
          eq(savedNotes.episodeId, episode.id),
        ),
      );

    if (existingNotes.length === 0) {
      await db.insert(savedNotes).values({
        learnerUserId: authUser.id,
        episodeId: episode.id,
        title: episode.title,
        bulletsJson: episode.recapBullets,
      });
    }

    // Update learner XP & streak
    const [profile] = await db
      .select()
      .from(learnerProfiles)
      .where(eq(learnerProfiles.userId, authUser.id));

    let streakDays = 1;
    let totalXp = xpEarned;

    if (profile) {
      const today = todayStr();
      const yesterday = new Date(Date.now() - 86400000)
        .toISOString()
        .slice(0, 10);

      if (profile.lastActiveDate === today) {
        streakDays = Math.max(1, profile.streakDays);
      } else if (profile.lastActiveDate === yesterday) {
        streakDays = profile.streakDays + 1;
      } else {
        streakDays = 1;
      }

      totalXp = profile.xp + xpEarned;

      await db
        .update(learnerProfiles)
        .set({
          xp: totalXp,
          streakDays,
          lastActiveDate: today,
          updatedAt: new Date(),
        })
        .where(eq(learnerProfiles.id, profile.id));
    }

    await advanceMission(authUser.id, "complete_episode");

    return c.json({
      quizScore,
      correctCount,
      totalQuestions: total,
      xpEarned,
      totalXp,
      streakDays,
      results,
      recapBullets: episode.recapBullets,
    });
  },
);

/**
 * POST /api/playback/report
 * One-tap mistake / unsafe content reporting.
 */
playbackRoutes.post(
  "/report",
  zValidator("json", MistakeReportInputSchema),
  async (c) => {
    const authUser = c.get("user");
    const input = c.req.valid("json");

    const [report] = await db
      .insert(mistakeReports)
      .values({
        reporterUserId: authUser.id,
        episodeId: input.episodeId,
        stepId: input.stepId,
        category: input.category,
        description: input.description,
      })
      .returning();

    return c.json({ report }, 201);
  },
);

/**
 * POST /api/playback/homework-hint
 * Uses Sarvam Document AI + Sarvam 105B to give step-by-step hints on homework photos/questions.
 */
playbackRoutes.post(
  "/homework-hint",
  zValidator(
    "json",
    z.object({
      prompt: z.string().min(3).max(1000),
      imageBase64: z.string().optional(),
      language: z.string().default("en-IN"),
    }),
  ),
  async (c) => {
    const input = c.req.valid("json");
    const result = await parseDocumentWithSarvamVision(input);
    return c.json(result);
  },
);

/**
 * POST /api/playback/dictate
 * Uses Sarvam Dictate for long spoken Teach Pip explanations.
 */
playbackRoutes.post("/dictate", async (c) => {
  const formData = await c.req.formData();
  const file = formData.get("audio");
  const language = String(formData.get("language") ?? "en-IN");

  if (!(file instanceof File)) {
    return c.json({ error: "Missing 'audio' file field" }, 400);
  }

  const arrayBuffer = await file.arrayBuffer();
  const result = await dictateLongExplanation({
    audioBuffer: Buffer.from(arrayBuffer),
    mimeType: file.type || "audio/wav",
    language,
  });

  return c.json(result);
});
