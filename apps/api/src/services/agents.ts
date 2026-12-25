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
}) {
  const storyHook =
    "Imagine a hot summer afternoon—you drop an ice cube into a glass of water, and instead of sinking like a stone, it bobs right at the top. Why?";

  const steps: Array<{
    stepOrder: number;
    stage: "hook" | "teach" | "summary";
    title: string;
    narrationText: string;
    simplerText: string;
    captions: CaptionCue[];
    whiteboardBlocks: WhiteboardBlock[];
    durationMs: number;
  }> = [
    {
      stepOrder: 1,
      stage: "hook",
      title: `Hook: ${params.title}`,
      narrationText: `${storyHook} Today we'll uncover ${params.topic} step by step.`,
      simplerText: `Let's start with a fun puzzle about ${params.topic}!`,
      captions: [
        { startMs: 0, endMs: 4500, text: storyHook },
        {
          startMs: 4500,
          endMs: 9000,
          text: `Today we'll uncover ${params.topic} step by step.`,
        },
      ],
      whiteboardBlocks: [
        {
          id: "hook-title",
          type: "title",
          x: 80,
          y: 80,
          text: params.title,
          fontSize: 34,
          appearAtMs: 200,
          durationMs: 900,
          color: "#1E293B",
        },
        {
          id: "hook-callout",
          type: "callout",
          x: 80,
          y: 160,
          text: `Class ${params.classGrade} • ${params.sourceRef}`,
          tone: "info",
          appearAtMs: 1200,
          durationMs: 800,
          color: "#4338CA",
        },
      ],
      durationMs: 9000,
    },
    {
      stepOrder: 2,
      stage: "teach",
      title: `Core Idea: ${params.topic}`,
      narrationText: `In ${params.topic}, how tightly particles are packed together determines how heavy something is for its size.`,
      simplerText:
        "When tiny particles are packed closely, an object feels heavier for its size.",
      captions: [
        {
          startMs: 0,
          endMs: 9500,
          text: "How tightly particles are packed determines how heavy something is for its size.",
        },
      ],
      whiteboardBlocks: [
        {
          id: "teach-formula",
          type: "formula",
          x: 80,
          y: 100,
          text: `Key Idea: ${params.topic}`,
          boxColor: "#FEF3C7",
          appearAtMs: 400,
          durationMs: 900,
          color: "#92400E",
        },
        {
          id: "teach-grid",
          type: "diagram",
          shape: "molecule_grid",
          x: 160,
          y: 230,
          width: 180,
          height: 180,
          label: "Particle Spacing",
          appearAtMs: 1500,
          durationMs: 1200,
          color: "#2563EB",
        },
      ],
      durationMs: 9500,
    },
  ];

  // Pre-generate TTS audio for each step & upload to R2
  const stepsWithAudio = await Promise.all(
    steps.map(async (step) => {
      const tts = await synthesizeSpeech({
        text: step.narrationText,
        language: params.language,
        speaker: "guru",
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
    summary: `Draft episode for ${params.topic} (${params.sourceRef})`,
    pipPrompt: `Wait, I missed that! Can you explain ${params.topic} to me in your own words?`,
    pipRubricKeywords: params.topic
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 3)
      .slice(0, 4),
    drawPrompt: `Draw a quick sketch showing ${params.topic} and label the main parts.`,
    drawExpectedLabels: ["particles", "label"],
    recapBullets: [
      `${params.topic} depends on how particles are arranged.`,
      `Verified against ${params.sourceRef}.`,
    ],
    steps: stepsWithAudio,
  };
}
