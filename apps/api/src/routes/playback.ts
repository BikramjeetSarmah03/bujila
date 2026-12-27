import {
  LearnerDrawingRequestSchema,
  MistakeReportInputSchema,
  QuizSubmissionSchema,
  RaiseHandRequestSchema,
  TeachPipRequestSchema,
  type WhiteboardBlock,
} from "@bujila/shared";
import { zValidator } from "@hono/zod-validator";
import { and, asc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { generateGraphSpec } from "../services/cookbook-services.js";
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
import { putMediaObject } from "../services/r2.js";
import {
  dictateLongExplanation,
  parseDocumentWithSarvamVision,
  transliterateToRoman,
} from "../services/sarvam-adapters.js";
import {
  generateChatCompletion,
  isAgeSafeText,
  streamChatCompletion,
  synthesizeSpeech,
  transcribeSpeech,
} from "../services/sarvam.js";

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
    if (correctCount >= 2) {
      await advanceMission(authUser.id, "combo_2x");
    }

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

async function buildAgentResponse(params: {
  message: string;
  language: string;
  history: Array<{ role: "user" | "guru"; text: string }>;
  userId: string;
}) {
  if (!isAgeSafeText(params.message)) {
    return {
      replyText:
        "I can only help with school learning, science, maths, and languages. Let's explore a fun topic!",
      romanizedText: null as string | null,
      audioUrl: null as string | null,
      language: params.language,
    };
  }

  const historyLines = params.history
    .slice(-6)
    .map((m) => `${m.role === "user" ? "Student" : "Bujila"}: ${m.text}`)
    .join("\n");

  const systemPrompt = [
    "You are Bujila, a warm, cheerful AI tutor for students.",
    `Respond in language ${params.language}.`,
    'Output ONLY valid JSON (no markdown fences) with keys: replyText (2-3 short spoken sentences), boardKind ("fractionCircle" | "fractionStrips" | "kanaRow" | "beaker" | "molecule_grid" | "formula" | "none"), formulaText (short optional equation/concept), label (short diagram label), parts (number 1-8 for fractionCircle), shaded (number 0-8 for fractionCircle), kanaItems (array of 1-5 kana strings if Japanese).',
  ].join(" ");

  const userPrompt = historyLines
    ? `Recent chat:\n${historyLines}\n\nStudent: ${params.message}`
    : `Student: ${params.message}`;

  const llmRaw = await generateChatCompletion({
    systemPrompt,
    userPrompt,
    temperature: 0.35,
    maxTokens: 900,
    usageContext: {
      feature: "agent.chat",
      userId: params.userId,
      details: `${params.language}: ${params.message.slice(0, 60)}`,
    },
  });

  let parsed: {
    replyText?: string;
    boardKind?: string;
    formulaText?: string;
    label?: string;
    parts?: number;
    shaded?: number;
    kanaItems?: string[];
  } | null = null;

  if (llmRaw) {
    try {
      const cleaned = llmRaw
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```$/i, "")
        .trim();
      parsed = JSON.parse(cleaned);
    } catch {
      parsed = { replyText: llmRaw };
    }
  }

  const replyText =
    parsed?.replyText?.trim() ||
    `Great question about "${params.message}"! Let's break it down with a simple everyday example.`;

  const whiteboardBlocks: WhiteboardBlock[] = [];
  const boardId = `ag-${Date.now()}`;
  const kind = parsed?.boardKind ?? "none";

  if (/\b(graph|chart|plot|bar chart|pie chart|line graph|scatter)\b/i.test(params.message)) {
    const graphResult = await generateGraphSpec({
      prompt: params.message,
      language: params.language,
      usageContext: {
        feature: "agent.graph",
        userId: params.userId,
        details: params.message.slice(0, 60),
      },
    });
    whiteboardBlocks.push(graphResult.whiteboardBlock);
  } else if (kind === "fractionCircle") {
    whiteboardBlocks.push({
      id: `${boardId}-fc`,
      type: "fractionCircle",
      cx: 500,
      cy: 300,
      radius: 150,
      parts: Math.max(1, Math.min(8, parsed?.parts ?? 4)),
      shaded: Math.max(0, Math.min(8, parsed?.shaded ?? 1)),
      unequal: false,
      label: parsed?.label ?? "Fraction Model",
      appearAtMs: 0,
      durationMs: 600,
      color: "#D97706",
    });
  } else if (kind === "fractionStrips") {
    whiteboardBlocks.push({
      id: `${boardId}-fs`,
      type: "fractionStrips",
      denominators: [1, 2, 4],
      appearAtMs: 0,
      durationMs: 600,
      color: "#4F46E5",
    });
  } else if (kind === "kanaRow" && parsed?.kanaItems?.length) {
    whiteboardBlocks.push({
      id: `${boardId}-kr`,
      type: "kanaRow",
      items: parsed.kanaItems.slice(0, 5),
      appearAtMs: 0,
      durationMs: 600,
      color: "#E11D48",
    });
  } else if (kind === "beaker" || kind === "molecule_grid") {
    whiteboardBlocks.push({
      id: `${boardId}-diag`,
      type: "diagram",
      shape: kind,
      x: 340,
      y: 160,
      width: 320,
      height: 240,
      label: parsed?.label ?? params.message.slice(0, 32),
      appearAtMs: 0,
      durationMs: 600,
      color: "#0284C7",
    });
  } else if (kind === "formula" || parsed?.formulaText) {
    whiteboardBlocks.push({
      id: `${boardId}-form`,
      type: "formula",
      x: 120,
      y: 200,
      text: parsed?.formulaText ?? parsed?.label ?? params.message.slice(0, 42),
      boxColor: "#FEF3C7",
      appearAtMs: 0,
      durationMs: 600,
      color: "#92400E",
    });
  } else if (/rainbow|light|prism|color/i.test(params.message)) {
    whiteboardBlocks.push(
      {
        id: `${boardId}-rb-title`,
        type: "title",
        x: 90,
        y: 90,
        text: "Sunlight → 7 Rainbow Colors",
        fontSize: 34,
        appearAtMs: 0,
        durationMs: 500,
        color: "#4F46E5",
      },
      {
        id: `${boardId}-rb-form`,
        type: "formula",
        x: 110,
        y: 210,
        text: "V • I • B • G • Y • O • R (Prism Refraction)",
        boxColor: "#FEF3C7",
        appearAtMs: 0,
        durationMs: 500,
        color: "#B45309",
      },
    );
  }

  const [romanizedText, tts] = await Promise.all([
    transliterateToRoman({
      text: replyText,
      sourceLanguage: params.language,
      usageContext: {
        feature: "agent.transliterate",
        userId: params.userId,
        details: params.language,
      },
    }),
    synthesizeSpeech({
      text: replyText,
      language: params.language,
      speaker: "guru",
      usageContext: {
        feature: "agent.tts",
        userId: params.userId,
        details: params.language,
      },
    }),
  ]);

  const key = `agent/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${tts.extension}`;
  const stored = await putMediaObject(key, tts.audioBuffer, tts.contentType);

  return {
    replyText,
    romanizedText,
    whiteboardBlocks,
    audioUrl: stored.url,
    language: params.language,
  };
}

/**
 * POST /api/playback/agent-turn
 * Interactive text turn with Bujila Voice Agent (Sarvam 105B + Bulbul v3).
 */
playbackRoutes.post(
  "/agent-turn",
  zValidator(
    "json",
    z.object({
      message: z.string().min(1).max(1000),
      language: z.string().default("en-IN"),
      history: z
        .array(
          z.object({
            role: z.enum(["user", "guru"]),
            text: z.string(),
          }),
        )
        .default([]),
    }),
  ),
  async (c) => {
    const authUser = c.get("user");
    const input = c.req.valid("json");
    const res = await buildAgentResponse({
      ...input,
      userId: authUser.id,
    });
    await advanceMission(authUser.id, "ask_doubt");
    return c.json(res);
  },
);

/**
 * POST /api/playback/agent-stream
 * HTTP streaming (NDJSON) turn with Bujila Voice Agent: streams Sarvam 105B tokens,
 * then sends mini-whiteboard blocks, Romanized text, and Bulbul v3 audio URL.
 */
playbackRoutes.post(
  "/agent-stream",
  zValidator(
    "json",
    z.object({
      message: z.string().min(1).max(1000),
      language: z.string().default("en-IN"),
      history: z
        .array(
          z.object({
            role: z.enum(["user", "guru"]),
            text: z.string(),
          }),
        )
        .default([]),
    }),
  ),
  async (c) => {
    const authUser = c.get("user");
    const input = c.req.valid("json");
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        const send = (obj: unknown) => {
          controller.enqueue(encoder.encode(`${JSON.stringify(obj)}\n`));
        };

        try {
          if (!isAgeSafeText(input.message)) {
            send({
              type: "done",
              replyText:
                "I can only help with school learning, science, maths, and languages.",
              romanizedText: null,
              whiteboardBlocks: [],
              audioUrl: null,
              language: input.language,
            });
            controller.close();
            return;
          }

          const historyLines = input.history
            .slice(-6)
            .map(
              (m) => `${m.role === "user" ? "Student" : "Bujila"}: ${m.text}`,
            )
            .join("\n");

          const systemPrompt = [
            "You are Bujila, a warm, cheerful AI tutor for students.",
            `Respond naturally in language ${input.language}.`,
            "Keep your answer clear, friendly, and under 3 short sentences so it sounds great spoken aloud.",
          ].join(" ");

          const userPrompt = historyLines
            ? `Recent chat:\n${historyLines}\n\nStudent: ${input.message}`
            : `Student: ${input.message}`;

          const streamed = await streamChatCompletion({
            systemPrompt,
            userPrompt,
            temperature: 0.35,
            maxTokens: 900,
            usageContext: {
              feature: "agent.stream",
              userId: authUser.id,
              details: `${input.language}: ${input.message.slice(0, 60)}`,
            },
            onToken: (delta) => {
              send({ type: "delta", text: delta });
            },
          });

          const replyText =
            streamed ||
            `Great question about "${input.message}"! Let's break it down with a simple everyday example.`;

          const whiteboardBlocks: WhiteboardBlock[] = [];
          const boardId = `ag-${Date.now()}`;
          if (/rainbow|light|prism|color/i.test(input.message)) {
            whiteboardBlocks.push(
              {
                id: `${boardId}-rb-title`,
                type: "title",
                x: 90,
                y: 90,
                text: "Sunlight → 7 Rainbow Colors",
                fontSize: 34,
                appearAtMs: 0,
                durationMs: 500,
                color: "#4F46E5",
              },
              {
                id: `${boardId}-rb-form`,
                type: "formula",
                x: 110,
                y: 210,
                text: "V • I • B • G • Y • O • R (Prism Refraction)",
                boxColor: "#FEF3C7",
                appearAtMs: 0,
                durationMs: 500,
                color: "#B45309",
              },
            );
          } else if (/fraction|1\/2|1\/4|half|quarter/i.test(input.message)) {
            whiteboardBlocks.push({
              id: `${boardId}-fs`,
              type: "fractionStrips",
              denominators: [1, 2, 4],
              appearAtMs: 0,
              durationMs: 500,
              color: "#4F46E5",
            });
          } else if (/gravity|force|formula|density/i.test(input.message)) {
            whiteboardBlocks.push({
              id: `${boardId}-form`,
              type: "formula",
              x: 110,
              y: 200,
              text: input.message.slice(0, 42),
              boxColor: "#FEF3C7",
              appearAtMs: 0,
              durationMs: 500,
              color: "#92400E",
            });
          }

          const [romanizedText, tts] = await Promise.all([
            transliterateToRoman({
              text: replyText,
              sourceLanguage: input.language,
              usageContext: {
                feature: "agent.transliterate",
                userId: authUser.id,
                details: input.language,
              },
            }),
            synthesizeSpeech({
              text: replyText,
              language: input.language,
              speaker: "guru",
              usageContext: {
                feature: "agent.tts",
                userId: authUser.id,
                details: input.language,
              },
            }),
          ]);

          const key = `agent/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${tts.extension}`;
          const stored = await putMediaObject(
            key,
            tts.audioBuffer,
            tts.contentType,
          );

          await advanceMission(authUser.id, "ask_doubt");

          send({
            type: "done",
            replyText,
            romanizedText,
            whiteboardBlocks,
            audioUrl: stored.url,
            language: input.language,
          });
        } catch (err) {
          send({
            type: "error",
            error: err instanceof Error ? err.message : "Streaming failed",
          });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    });
  },
);

/**
 * POST /api/playback/agent-voice
 * One-shot voice turn: Saaras STT -> Sarvam 105B -> Bulbul v3.
 */
playbackRoutes.post("/agent-voice", async (c) => {
  const authUser = c.get("user");
  const formData = await c.req.formData();
  const file = formData.get("audio");
  const language = String(formData.get("language") ?? "en-IN");
  const rawHistory = String(formData.get("history") ?? "[]");

  if (!(file instanceof File)) {
    return c.json({ error: "Missing 'audio' file field" }, 400);
  }

  let history: Array<{ role: "user" | "guru"; text: string }> = [];
  try {
    history = JSON.parse(rawHistory);
  } catch {
    history = [];
  }

  const arrayBuffer = await file.arrayBuffer();
  const stt = await transcribeSpeech({
    audioBuffer: Buffer.from(arrayBuffer),
    mimeType: file.type || "audio/m4a",
    language,
    usageContext: {
      feature: "agent.stt",
      userId: authUser.id,
      details: language,
    },
  });

  if (!stt.transcript.trim()) {
    return c.json(
      { error: "Could not hear speech clearly. Please try again." },
      422,
    );
  }

  const reply = await buildAgentResponse({
    message: stt.transcript,
    language,
    history,
    userId: authUser.id,
  });
  await advanceMission(authUser.id, "ask_doubt");

  return c.json({
    transcript: stt.transcript,
    ...reply,
  });
});
