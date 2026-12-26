import type { CaptionCue, WhiteboardBlock } from "@bujila/shared";
import { putMediaObject } from "./r2.js";
import { evaluateWithPrism } from "./sarvam-adapters.js";
import {
  generateChatCompletion,
  isAgeSafeText,
  synthesizeSpeech,
} from "./sarvam.js";

/**
 * Bujila Agent: Answers a live "Raise Hand" doubt in the learner's language,
 * grounded in the current episode step, with explicit honesty when unsure.
 */
export async function answerRaiseHandDoubt(params: {
  episodeTitle: string;
  stepTitle: string;
  stepNarration: string;
  sourceRef: string;
  questionText: string;
  language: string;
  explainSimpler: boolean;
}): Promise<{
  answerText: string;
  audioUrl: string | null;
  uncertain: boolean;
  sourceNote: string | null;
}> {
  if (!isAgeSafeText(params.questionText)) {
    return {
      answerText:
        "I can only help with school science and learning questions here. Let's get back to our lesson!",
      audioUrl: null,
      uncertain: false,
      sourceNote: null,
    };
  }

  const styleNote = params.explainSimpler
    ? "Use super simple everyday words suitable for a 10-year-old."
    : "Use clear, friendly Class 6-8 language with one quick everyday analogy.";

  const langNote =
    params.language === "hi-IN"
      ? "Reply in natural Hinglish (easy Hindi + English science terms)."
      : params.language === "as-IN"
        ? "Reply in simple Assamese or clear English if scientific terms require it."
        : "Reply in warm, clear Indian English.";

  const systemPrompt = [
    "You are Bujila, a kind AI science teacher for Classes 6-8.",
    styleNote,
    langNote,
    "Keep your answer under 3 short sentences so it plays in under 10 seconds.",
    "If the question is outside this topic or you are not sure, explicitly say 'I'm not completely sure about that' instead of guessing.",
  ].join(" ");

  const userPrompt = `Lesson: ${params.episodeTitle}\nCurrent step: ${params.stepTitle}\nStep explanation: ${params.stepNarration}\nSource: ${params.sourceRef}\n\nStudent's doubt: ${params.questionText}`;

  const llmReply = await generateChatCompletion({
    systemPrompt,
    userPrompt,
    temperature: 0.25,
    maxTokens: 220,
    usageContext: {
      feature: "playback.raise_hand",
      details: `${params.episodeTitle}: ${params.questionText.slice(0, 80)}`,
    },
  });

  const answerText =
    llmReply ??
    buildFallbackDoubtAnswer(
      params.questionText,
      params.stepTitle,
      params.stepNarration,
      params.explainSimpler,
    );

  const uncertain = /not completely sure|don't know|outside this topic/i.test(
    answerText,
  );

  const tts = await synthesizeSpeech({
    text: answerText,
    language: params.language,
    speaker: "guru",
    usageContext: {
      feature: "playback.raise_hand_tts",
      details: params.episodeTitle,
    },
  });

  const key = `doubts/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${tts.extension}`;
  const stored = await putMediaObject(key, tts.audioBuffer, tts.contentType);

  return {
    answerText,
    audioUrl: stored.url,
    uncertain,
    sourceNote: uncertain ? null : params.sourceRef,
  };
}

function buildFallbackDoubtAnswer(
  question: string,
  stepTitle: string,
  stepNarration: string,
  simpler: boolean,
): string {
  const q = question.toLowerCase();
  if (q.includes("why") || q.includes("how") || q.includes("what")) {
    const prefix = simpler ? "Think of it simply: " : "Great question! ";
    const core = stepNarration.split(".").slice(0, 2).join(".").trim();
    return `${prefix}In "${stepTitle}", ${core}. Does that clear up what you were wondering?`;
  }
  return `I'm not completely sure about "${question}" outside "${stepTitle}". Let's stick to our NCERT lesson: ${stepNarration.split(".")[0]}.`;
}

/**
 * Pip Agent: Evaluates the learner's teach-back explanation against rubric keywords.
 */
export async function evaluateTeachPip(params: {
  episodeTitle: string;
  pipPrompt: string;
  rubricKeywords: string[];
  explanationText: string;
  language: string;
}): Promise<{
  score: number;
  passed: boolean;
  pipReply: string;
  coveredConcepts: string[];
  missingConcepts: string[];
  audioUrl: string | null;
}> {
  const lower = params.explanationText.toLowerCase();
  const coveredConcepts = params.rubricKeywords.filter((kw) =>
    lower.includes(kw.toLowerCase()),
  );
  const missingConcepts = params.rubricKeywords.filter(
    (kw) => !lower.includes(kw.toLowerCase()),
  );

  const keywordRatio =
    params.rubricKeywords.length > 0
      ? coveredConcepts.length / params.rubricKeywords.length
      : 1;

  // Word-effort bonus so thoughtful explanations with synonyms still score fairly
  const wordCount = params.explanationText.trim().split(/\s+/).length;
  const effortBonus = wordCount >= 12 ? 20 : wordCount >= 6 ? 10 : 0;
  const prism = await evaluateWithPrism({
    topic: params.episodeTitle,
    rubricKeywords: params.rubricKeywords,
    explanationText: params.explanationText,
    usageContext: {
      feature: "playback.teach_pip_prism",
      details: params.episodeTitle,
    },
  });
  const rawScore = Math.min(
    100,
    Math.round(keywordRatio * 65 + effortBonus + prism.confidence * 15),
  );
  const passed = rawScore >= 60 && prism.understood;

  const llmReply = await generateChatCompletion({
    systemPrompt:
      "You are Pip, a curious, friendly classmate who was confused about the lesson. Respond in 2 short sentences to the student's explanation: praise what they explained clearly, and if any key idea is missing, ask one gentle follow-up question.",
    userPrompt: `Topic: ${params.episodeTitle}\nPip asked: ${params.pipPrompt}\nStudent explained: ${params.explanationText}\nCovered ideas: ${coveredConcepts.join(", ") || "general idea"}\nMissing ideas: ${missingConcepts.join(", ") || "none"}`,
    temperature: 0.4,
    maxTokens: 160,
    usageContext: {
      feature: "playback.teach_pip",
      details: params.episodeTitle,
    },
  });

  const pipReply =
    llmReply ??
    (passed
      ? `Ooh, that makes so much sense now! I especially liked how you explained ${coveredConcepts[0] ?? "the main idea"}.`
      : `Thanks for trying to help me! I'm still a little confused about ${missingConcepts[0] ?? "how it works"} — could you add that part?`);

  const tts = await synthesizeSpeech({
    text: pipReply,
    language: params.language,
    speaker: "pip",
    usageContext: {
      feature: "playback.teach_pip_tts",
      details: params.episodeTitle,
    },
  });
  const stored = await putMediaObject(
    `pip/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${tts.extension}`,
    tts.audioBuffer,
    tts.contentType,
  );

  return {
    score: rawScore,
    passed,
    pipReply,
    coveredConcepts,
    missingConcepts,
    audioUrl: stored.url,
  };
}

/**
 * Evaluates the learner's whiteboard sketch metadata and labels.
 */
export function evaluateLearnerDrawing(params: {
  strokeCount: number;
  labelsUsed: string[];
  expectedLabels: string[];
}): {
  score: number;
  passed: boolean;
  feedback: string;
} {
  const lowerLabels = params.labelsUsed.map((l) => l.toLowerCase().trim());
  const matched = params.expectedLabels.filter((exp) =>
    lowerLabels.some((l) => l.includes(exp.toLowerCase())),
  );

  const labelScore =
    params.expectedLabels.length > 0
      ? (matched.length / params.expectedLabels.length) * 60
      : 60;
  const strokeScore = params.strokeCount >= 3 ? 40 : params.strokeCount * 12;
  const score = Math.min(100, Math.round(labelScore + strokeScore));
  const passed = score >= 50;

  const feedback = passed
    ? `Nice diagram! Your ${params.strokeCount} strokes clearly show the concept${matched.length ? ` (${matched.join(", ")})` : ""}.`
    : `Good start! Try adding a couple more strokes and labeling ${params.expectedLabels[0] ?? "the key parts"}.`;

  return { score, passed, feedback };
}

/**
 * Planner + Bujila + Animator + Sleuth Pipeline:
 * Generates a structured draft episode ready for human review in the Admin Portal.
 */
export async function generateEpisodePipeline(params: {
  title: string;
  topic: string;
  classGrade: number;
  language: string;
  sourceRef: string;
  userId?: string;
}) {
  let aiPlan: {
    summary?: string;
    storyHook?: string;
    pipPrompt?: string;
    pipRubricKeywords?: string[];
    drawPrompt?: string;
    drawExpectedLabels?: string[];
    recapBullets?: string[];
    steps?: Array<{
      stage: "hook" | "teach" | "summary";
      title: string;
      narrationText: string;
      simplerText: string;
      formula?: string;
      callout?: string;
    }>;
    quizQuestions?: Array<{
      prompt: string;
      options: string[];
      correctIndex: number;
      hint: string;
      explanation: string;
    }>;
  } | null = null;

  const rawJson = await generateChatCompletion({
    systemPrompt:
      "You are Bujila's curriculum planner. Output ONLY valid JSON (no markdown fences) with keys: summary, storyHook, pipPrompt, pipRubricKeywords (array of 3-5 lowercase keywords), drawPrompt, drawExpectedLabels (array of 2-3 labels), recapBullets (array of 2-3 bullets), steps (array of 3 objects with stage 'hook'|'teach'|'summary', title, narrationText, simplerText, formula, callout), and quizQuestions (array of 2 objects with prompt, options (4 strings), correctIndex (0-3), hint, explanation).",
    userPrompt: `Create an interactive Class ${params.classGrade} lesson titled "${params.title}" on topic "${params.topic}" aligned to "${params.sourceRef}" in language "${params.language}". Keep each step narrationText concise (2-3 sentences).`,
    temperature: 0.35,
    maxTokens: 1200,
    usageContext: {
      feature: "admin.generate_episode",
      userId: params.userId,
      details: `${params.title} (${params.language})`,
    },
  });

  if (rawJson) {
    try {
      const cleaned = rawJson
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```$/i, "")
        .trim();
      aiPlan = JSON.parse(cleaned);
    } catch {
      aiPlan = null;
    }
  }

  const storyHook =
    aiPlan?.storyHook ??
    `Let's explore "${params.title}"! Have you ever wondered how ${params.topic} works in everyday life?`;

  const rawSteps =
    aiPlan?.steps && aiPlan.steps.length > 0
      ? aiPlan.steps
      : [
          {
            stage: "hook" as const,
            title: `Hook: ${params.title}`,
            narrationText: `${storyHook} Today we'll uncover ${params.topic} step by step.`,
            simplerText: `Let's start with a fun puzzle about ${params.topic}!`,
            callout: `Class ${params.classGrade} • ${params.sourceRef}`,
          },
          {
            stage: "teach" as const,
            title: `Core Idea: ${params.topic}`,
            narrationText: `In ${params.topic}, understanding the relationship between the parts helps us predict what happens next.`,
            simplerText: `Think of ${params.topic} as simple building blocks working together.`,
            formula: `Key Idea: ${params.topic}`,
          },
          {
            stage: "summary" as const,
            title: `Recap: ${params.title}`,
            narrationText: `Great job! Remember the core rule of ${params.topic} and try explaining it to Pip.`,
            simplerText: `You learned ${params.topic}!`,
            callout: "Ready to teach Pip!",
          },
        ];

  const steps: Array<{
    stepOrder: number;
    stage: "hook" | "teach" | "summary";
    title: string;
    narrationText: string;
    simplerText: string;
    captions: CaptionCue[];
    whiteboardBlocks: WhiteboardBlock[];
    durationMs: number;
  }> = rawSteps.map((s, idx) => {
    const durationMs = Math.max(5500, s.narrationText.length * 65);
    const blocks: WhiteboardBlock[] = [
      {
        id: `gen-s${idx + 1}-title`,
        type: "title",
        x: 80,
        y: 80,
        text: s.title,
        fontSize: 32,
        appearAtMs: 200,
        durationMs: 800,
        color: "#1E293B",
      },
    ];
    if (s.formula) {
      blocks.push({
        id: `gen-s${idx + 1}-formula`,
        type: "formula",
        x: 80,
        y: 170,
        text: s.formula,
        boxColor: "#FEF3C7",
        appearAtMs: 600,
        durationMs: 900,
        color: "#92400E",
      });
    }
    if (s.callout) {
      blocks.push({
        id: `gen-s${idx + 1}-callout`,
        type: "callout",
        x: 80,
        y: s.formula ? 290 : 180,
        text: s.callout,
        tone: "info",
        appearAtMs: 900,
        durationMs: 900,
        color: "#4338CA",
      });
    }
    return {
      stepOrder: idx + 1,
      stage: s.stage,
      title: s.title,
      narrationText: s.narrationText,
      simplerText: s.simplerText,
      captions: [{ startMs: 0, endMs: durationMs, text: s.narrationText }],
      whiteboardBlocks: blocks,
      durationMs,
    };
  });

  // Pre-generate TTS audio for each step & upload to R2
  const stepsWithAudio = await Promise.all(
    steps.map(async (step) => {
      const tts = await synthesizeSpeech({
        text: step.narrationText,
        language: params.language,
        speaker: "guru",
        usageContext: {
          feature: "admin.generate_episode_tts",
          userId: params.userId,
          details: step.title,
        },
      });
      const stored = await putMediaObject(
        `episodes/generated-${Date.now()}-step-${step.stepOrder}.${tts.extension}`,
        tts.audioBuffer,
        tts.contentType,
      );
      return {
        ...step,
        audioR2Key: stored.key,
      };
    }),
  );

  return {
    storyHook,
    summary:
      aiPlan?.summary ??
      `Interactive lesson on ${params.topic} (${params.sourceRef})`,
    pipPrompt:
      aiPlan?.pipPrompt ??
      `Wait, I missed that! Can you explain ${params.topic} to me in your own words?`,
    pipRubricKeywords:
      aiPlan?.pipRubricKeywords && aiPlan.pipRubricKeywords.length > 0
        ? aiPlan.pipRubricKeywords
        : params.topic
            .toLowerCase()
            .split(/\s+/)
            .filter((w) => w.length > 3)
            .slice(0, 4),
    drawPrompt:
      aiPlan?.drawPrompt ??
      `Draw a quick sketch showing ${params.topic} and label the main parts.`,
    drawExpectedLabels:
      aiPlan?.drawExpectedLabels && aiPlan.drawExpectedLabels.length > 0
        ? aiPlan.drawExpectedLabels
        : ["concept", "label"],
    recapBullets:
      aiPlan?.recapBullets && aiPlan.recapBullets.length > 0
        ? aiPlan.recapBullets
        : [
            `Core concept of ${params.topic}`,
            `Aligned with ${params.sourceRef}`,
          ],
    steps: stepsWithAudio,
    quizQuestions: aiPlan?.quizQuestions ?? [],
  };
}
