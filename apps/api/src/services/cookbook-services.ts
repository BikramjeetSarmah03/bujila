import crypto from "node:crypto";
import {
  type DocumentIngest,
  type DoubtRequest,
  type DoubtResponse,
  type ExplainMode,
  type GraphSpec,
  GraphSpecSchema,
  type PresentationDeck,
  type PresentationRequest,
  type PresentationSlide,
  type WhiteboardBlock,
} from "@bujila/shared";
import { and, asc, desc, eq } from "drizzle-orm";
import pdfParse from "pdf-parse";
import { db } from "../db/index.js";
import {
  studyDocumentPages,
  studyDocuments,
  studyPresentations,
} from "../db/schema.js";
import { env } from "../env.js";
import { putMediaObject } from "./r2.js";
import {
  parseDocumentWithSarvamVision,
  translateWithMayura,
  transliterateToRoman,
} from "./sarvam-adapters.js";
import {
  generateChatCompletion,
  mapLanguageToSarvam,
  synthesizeSpeech,
  transcribeSpeech,
} from "./sarvam.js";
import { type UsageContext, recordAiUsage } from "./usage-logger.js";

export async function ingestStudyDocument(
  input: DocumentIngest,
  userId: string,
  _usageContext?: UsageContext,
) {
  const bytes = Buffer.from(
    input.fileBase64.replace(/^data:[^;]+;base64,/, ""),
    "base64",
  );
  if (!bytes.length || bytes.length > 20 * 1024 * 1024)
    throw new Error("File must be between 1 byte and 20 MB.");
  const key = `studio/documents/${userId}/${crypto.randomUUID()}-${input.filename.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const stored = await putMediaObject(key, bytes, input.mimeType);
  let pages: string[] = [];
  if (
    input.mimeType === "application/pdf" ||
    input.filename.toLowerCase().endsWith(".pdf")
  ) {
    try {
      const parsed = await pdfParse(bytes);
      pages = parsed.text
        .split("\f")
        .map((p: string) => p.trim())
        .filter(Boolean);
      if (pages.length <= 1 && parsed.numpages > 1) {
        pages = Array.from({ length: parsed.numpages }, (_, i) =>
          i === 0 ? parsed.text.trim() : "",
        );
      }
    } catch {
      pages = [];
    }
  } else {
    const parsed = await parseDocumentWithSarvamVision({
      prompt: "Extract all readable text from this study page.",
      imageBase64: input.fileBase64.replace(/^data:[^;]+;base64,/, ""),
      language: input.language,
    });
    pages = [parsed.extractedSummary];
  }
  if (!pages.length)
    pages = [
      "No selectable text was found. Use the page image to ask a doubt, or upload a clearer scan.",
    ];
  const [doc] = await db
    .insert(studyDocuments)
    .values({
      learnerUserId: userId,
      filename: input.filename,
      mimeType: input.mimeType,
      sourceUrl: stored.url,
      pageCount: pages.length,
    })
    .returning();
  await db.insert(studyDocumentPages).values(
    pages.map((extractedText, i) => ({
      documentId: doc.id,
      pageNumber: i + 1,
      extractedText,
    })),
  );
  return {
    ...doc,
    pages: pages.map((extractedText, i) => ({
      pageNumber: i + 1,
      extractedText,
    })),
  };
}

export async function listStudyDocuments(userId: string) {
  return db
    .select()
    .from(studyDocuments)
    .where(eq(studyDocuments.learnerUserId, userId))
    .orderBy(asc(studyDocuments.createdAt));
}

export async function getStudyDocument(id: string, userId: string) {
  const [document] = await db
    .select()
    .from(studyDocuments)
    .where(
      and(eq(studyDocuments.id, id), eq(studyDocuments.learnerUserId, userId)),
    )
    .limit(1);
  if (!document) return null;
  const pages = await db
    .select()
    .from(studyDocumentPages)
    .where(eq(studyDocumentPages.documentId, id))
    .orderBy(asc(studyDocumentPages.pageNumber));
  return { ...document, pages };
}

export async function explainStudyPage(params: {
  documentId: string;
  pageNumber: number;
  userId: string;
  mode: ExplainMode;
  language: string;
  speaker?: "advait" | "suhani";
  usageContext?: UsageContext;
}) {
  const document = await getStudyDocument(params.documentId, params.userId);
  const page = document?.pages.find(
    (item) => item.pageNumber === params.pageNumber,
  );
  if (!document || !page) return null;
  const cacheKey = `${params.mode}:${mapLanguageToSarvam(params.language)}:${params.speaker ?? "advait"}`;
  const cached = page.explanationCache[cacheKey] as
    | {
        explanation?: string;
        romanizedText?: string | null;
        audioUrl?: string | null;
      }
    | undefined;
  if (cached?.explanation)
    return { ...cached, pageNumber: page.pageNumber, cached: true };
  const promptStyle: Record<ExplainMode, string> = {
    simple: "Explain in very simple words and short sentences.",
    doubt:
      "Explain by anticipating common doubts and clarifying each confusing idea.",
    long: "Give a detailed, thorough explanation with examples.",
  };
  const raw = await generateChatCompletion({
    systemPrompt: `You are a patient teacher for a school learner. ${promptStyle[params.mode]} Explain only the supplied page.`,
    userPrompt: page.extractedText.slice(0, 12000),
    temperature: 0.35,
    maxTokens: params.mode === "long" ? 1800 : 1000,
    model: "sarvam-105b",
    usageContext: params.usageContext,
  });
  const english =
    raw?.trim() || `This page is about: ${page.extractedText.slice(0, 500)}`;
  const translated = await translateWithMayura({
    text: english,
    sourceLanguage: "en-IN",
    targetLanguage: params.language,
    usageContext: params.usageContext,
  });
  const explanation = translated.translatedText;
  const romanizedText = await transliterateToRoman({
    text: explanation,
    sourceLanguage: params.language,
    usageContext: params.usageContext,
  });
  const chunks = explanation.match(/[\\s\\S]{1,480}/g) ?? [explanation];
  const audioBuffers: Buffer[] = [];
  let contentType = "audio/wav";
  for (const chunk of chunks) {
    const tts = await synthesizeSpeech({
      text: chunk,
      language: params.language,
      speaker: params.speaker === "suhani" ? "pip" : "guru",
      usageContext: params.usageContext,
    });
    audioBuffers.push(tts.audioBuffer);
    contentType = tts.contentType;
  }
  const audio = Buffer.concat(audioBuffers);
  const saved = await putMediaObject(
    `studio/documents/${params.documentId}/page-${params.pageNumber}-${crypto.randomUUID()}.wav`,
    audio,
    contentType,
  );
  const result = { explanation, romanizedText, audioUrl: saved.url };
  await db
    .update(studyDocumentPages)
    .set({ explanationCache: { ...page.explanationCache, [cacheKey]: result } })
    .where(eq(studyDocumentPages.id, page.id));
  return { ...result, pageNumber: page.pageNumber, cached: false };
}

const INDIC_SCRIPTS: Array<{ name: string; lo: number; hi: number }> = [
  { name: "Devanagari", lo: 0x0900, hi: 0x097f },
  { name: "Bengali", lo: 0x0980, hi: 0x09ff },
  { name: "Gurmukhi", lo: 0x0a00, hi: 0x0a7f },
  { name: "Gujarati", lo: 0x0a80, hi: 0x0aff },
  { name: "Oriya", lo: 0x0b00, hi: 0x0b7f },
  { name: "Tamil", lo: 0x0b80, hi: 0x0bff },
  { name: "Telugu", lo: 0x0c00, hi: 0x0c7f },
  { name: "Kannada", lo: 0x0c80, hi: 0x0cff },
  { name: "Malayalam", lo: 0x0d00, hi: 0x0d7f },
];

export function detectIndicScript(text: string): string | null {
  const counts = new Map<string, number>();
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    for (const s of INDIC_SCRIPTS) {
      if (cp >= s.lo && cp <= s.hi) {
        counts.set(s.name, (counts.get(s.name) ?? 0) + 1);
        break;
      }
    }
  }
  let topName: string | null = null;
  let topCount = 0;
  for (const [name, count] of counts.entries()) {
    if (count > topCount) {
      topCount = count;
      topName = name;
    }
  }
  return topName;
}

/**
 * Extracts the first valid JSON object or array from an LLM response,
 * skipping markdown fences and surrounding prose.
 */
export function extractJsonFromLlm<T = unknown>(raw: string): T | null {
  const text = raw.trim();
  if (!text) return null;
  const cleaned = text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Sarvam Text Language Identification (/text-lid) adapter.
 */
export async function identifyLanguageWithSarvam(params: {
  text: string;
  usageContext?: UsageContext;
}): Promise<{ languageCode: string; provider: "sarvam" | "mock" }> {
  const input = params.text.trim().slice(0, 1000);
  if (!input) {
    return { languageCode: "en-IN", provider: "mock" };
  }

  const startedAt = Date.now();
  if (env.SARVAM_API_KEY) {
    try {
      const res = await fetch(`${env.SARVAM_API_BASE_URL}/text-lid`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-subscription-key": env.SARVAM_API_KEY,
        },
        body: JSON.stringify({ input }),
      });

      if (res.ok) {
        const data = (await res.json()) as { language_code?: string };
        const detected = data.language_code ?? "en-IN";
        await recordAiUsage({
          provider: "sarvam",
          product: "mayura:v1",
          model: "text-lid",
          charactersUsed: input.length,
          latencyMs: Date.now() - startedAt,
          status: "success",
          usageContext: params.usageContext,
        });
        return { languageCode: detected, provider: "sarvam" };
      }
    } catch (err) {
      console.warn("[Sarvam text-lid] Falling back:", err);
      await recordAiUsage({
        provider: "sarvam",
        product: "mayura:v1",
        model: "text-lid",
        charactersUsed: input.length,
        latencyMs: Date.now() - startedAt,
        status: "error",
        usageContext: params.usageContext,
      });
    }
  }

  const script = detectIndicScript(input);
  const fallbackMap: Record<string, string> = {
    Devanagari: "hi-IN",
    Bengali: "bn-IN",
    Tamil: "ta-IN",
    Telugu: "te-IN",
    Kannada: "kn-IN",
    Malayalam: "ml-IN",
    Gujarati: "gu-IN",
    Gurmukhi: "pa-IN",
  };
  return {
    languageCode: script ? (fallbackMap[script] ?? "en-IN") : "en-IN",
    provider: "mock",
  };
}

/**
 * Regional Doubt Solver (Cookbook: Regional_Doubt_Solver)
 * Accepts text, voice (Saaras), or homework photo (Document AI),
 * auto-detects language with /text-lid, explains step-by-step via sarvam-105b,
 * adds Romanization, and synthesizes Bulbul audio.
 */
export async function solveRegionalDoubt(
  input: DoubtRequest,
  usageContext?: UsageContext,
): Promise<DoubtResponse> {
  let questionText = (input.question ?? "").trim();

  // 1. If audio was provided, transcribe via Saaras v3
  if (!questionText && input.audioBase64) {
    const cleanB64 = input.audioBase64.replace(/^data:[^;]+;base64,/, "");
    const stt = await transcribeSpeech({
      audioBuffer: Buffer.from(cleanB64, "base64"),
      mimeType: "audio/m4a",
      language: input.language === "auto" ? undefined : input.language,
      usageContext,
    });
    questionText = stt.transcript.trim();
  }

  // 2. If image was provided, extract text/hint via Document AI
  if (input.imageBase64) {
    const docResult = await parseDocumentWithSarvamVision({
      prompt: questionText || "Read and extract the homework question clearly.",
      imageBase64: input.imageBase64,
      language: input.language === "auto" ? "en-IN" : input.language,
    });
    if (!questionText) {
      questionText = docResult.extractedSummary;
    } else {
      questionText = `${questionText}\n\n[From scanned page]: ${docResult.extractedSummary}`;
    }
  }

  if (!questionText) {
    questionText = "Explain fractions with a simple everyday example.";
  }

  // 3. Detect language if requested
  const lid = await identifyLanguageWithSarvam({
    text: questionText,
    usageContext,
  });
  const targetLanguage =
    input.language && input.language !== "auto"
      ? mapLanguageToSarvam(input.language)
      : mapLanguageToSarvam(lid.languageCode);

  // 4. Generate grade-level explanation + practice questions with sarvam-105b
  const systemPrompt = [
    `You are a warm, patient school teacher explaining concepts to a Grade ${input.gradeLevel} student in language ${targetLanguage}.`,
    "Break down complex topics into easy-to-understand steps, give a relatable Indian everyday analogy, and end with 2-3 practice questions.",
    'Return ONLY valid JSON (no markdown fences) with keys: "explanation" (clear step-by-step text), "analogy" (1-2 sentence everyday example), "practiceQuestions" (array of 2-3 short question strings).',
  ].join(" ");

  const raw = await generateChatCompletion({
    systemPrompt,
    userPrompt: questionText,
    temperature: 0.4,
    maxTokens: 1400,
    model: "sarvam-105b",
    usageContext,
  });

  const parsed = raw
    ? extractJsonFromLlm<{
        explanation?: string;
        analogy?: string;
        practiceQuestions?: string[];
      }>(raw)
    : null;

  const explanation =
    parsed?.explanation?.trim() ||
    raw?.trim() ||
    `Let's solve this step by step! Break "${questionText.slice(0, 80)}" into smaller parts, check what is given, and solve one step at a time.`;

  const analogy = parsed?.analogy?.trim();
  const practiceQuestions = Array.isArray(parsed?.practiceQuestions)
    ? parsed.practiceQuestions.slice(0, 3).map(String)
    : [
        "Try solving a similar question with smaller numbers.",
        "Can you explain the first step in your own words?",
      ];

  // 5. Optional Romanization for Indic languages
  const romanizedText =
    targetLanguage !== "en-IN"
      ? await transliterateToRoman({
          text: explanation.slice(0, 500),
          sourceLanguage: targetLanguage,
          usageContext,
        })
      : null;

  // 6. Synthesize Bulbul v3 audio
  let audioUrl: string | null = null;
  const spokenSummary = analogy
    ? `${explanation}\n\n\nFor example: ${analogy}`
    : explanation;
  const tts = await synthesizeSpeech({
    text: spokenSummary.slice(0, 480),
    language: targetLanguage,
    speaker: "guru",
    usageContext,
  });
  if (tts.audioBuffer.byteLength > 0) {
    const key = `studio/doubts/${crypto.randomUUID()}.wav`;
    const stored = await putMediaObject(key, tts.audioBuffer, tts.contentType);
    audioUrl = stored.url;
  }

  return {
    questionText,
    detectedLanguage: lid.languageCode,
    targetLanguage,
    explanation,
    analogy,
    practiceQuestions,
    romanizedText,
    audioUrl,
    provider: raw ? "sarvam" : "mock",
  };
}

/**
 * Converts a validated GraphSpec into a WhiteboardBlock for native SVG rendering.
 */
export function graphSpecToWhiteboardBlock(
  spec: GraphSpec,
  appearAtMs = 0,
): WhiteboardBlock {
  return {
    id: `graph-${crypto.randomUUID().slice(0, 8)}`,
    type: "graph",
    appearAtMs,
    durationMs: 700,
    color: "#1E293B",
    chartType: spec.chart_type,
    title: spec.title,
    xLabel: spec.x_label,
    yLabel: spec.y_label,
    labels: spec.labels,
    series: spec.series,
  };
}

/**
 * AI Graph Generator (Cookbook: ai-graph-generator)
 * Calls sarvam-105b to produce a strict ChartSpec JSON with Indic-script awareness.
 */
export async function generateGraphSpec(params: {
  prompt: string;
  language?: string;
  usageContext?: UsageContext;
}): Promise<{
  chartSpec: GraphSpec;
  whiteboardBlock: WhiteboardBlock;
  scriptDetected: string | null;
  provider: "sarvam" | "mock";
}> {
  const script = detectIndicScript(params.prompt);
  const localizeInstruction = script
    ? `The user's request uses ${script} script. Write ALL chart text (title, x_label, y_label, labels, series names) in the SAME language and script as the request.`
    : "Write all chart text in clear, concise labels.";

  const systemPrompt = [
    "You are an expert data visualization assistant.",
    "Return ONLY one strict JSON object matching this schema; do not return code, markdown fences, or explanations:",
    '{"chart_type":"bar|line|scatter|pie|stacked_bar|area","title":"string","x_label":"string","y_label":"string","labels":["category"],"series":[{"name":"series name","values":[1.0],"color":"#4F46E5"}]}',
    "Rules: For pie charts, use exactly 1 series with non-negative values. For scatter charts, labels must be numeric x-axis values. Keep labels <= 8 items so it fits cleanly on mobile screens.",
    localizeInstruction,
  ].join("\n");

  const raw = await generateChatCompletion({
    systemPrompt,
    userPrompt: params.prompt,
    temperature: 0.2,
    maxTokens: 900,
    model: "sarvam-105b",
    usageContext: params.usageContext,
  });

  if (raw) {
    const parsedJson = extractJsonFromLlm<unknown>(raw);
    const validated = GraphSpecSchema.safeParse(parsedJson);
    if (validated.success) {
      return {
        chartSpec: validated.data,
        whiteboardBlock: graphSpecToWhiteboardBlock(validated.data),
        scriptDetected: script,
        provider: "sarvam",
      };
    }
  }

  // Deterministic fallback chart if model is offline or unparseable
  const fallbackSpec: GraphSpec = {
    chart_type: "bar",
    title: params.prompt.slice(0, 48) || "Sample Study Chart",
    x_label: "Category",
    y_label: "Value",
    labels: ["A", "B", "C", "D"],
    series: [{ name: "Values", values: [25, 45, 30, 60], color: "#4F46E5" }],
  };

  return {
    chartSpec: fallbackSpec,
    whiteboardBlock: graphSpecToWhiteboardBlock(fallbackSpec),
    scriptDetected: script,
    provider: "mock",
  };
}

const SLIDE_ACCENTS = ["#6C3BF5", "#0284C7", "#D97706", "#059669", "#E11D48"];

/**
 * Bracket-scanning JSON array extractor (Cookbook: AI_Presentation_Architect/json_parser.py).
 */
export function extractJsonArrayFromLlm(
  responseText: string,
): Array<Record<string, unknown>> | null {
  const text = (responseText || "")
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  if (!text) return null;

  let start = text.indexOf("[");
  while (start !== -1) {
    for (
      let end = text.lastIndexOf("]");
      end > start;
      end = text.lastIndexOf("]", end - 1)
    ) {
      try {
        const parsed = JSON.parse(text.slice(start, end + 1));
        if (
          Array.isArray(parsed) &&
          parsed.length > 0 &&
          parsed.every(
            (item) => item && typeof item === "object" && !Array.isArray(item),
          )
        ) {
          return parsed as Array<Record<string, unknown>>;
        }
      } catch {
        // continue scanning
      }
    }
    start = text.indexOf("[", start + 1);
  }
  return null;
}

/**
 * AI Presentation Architect (Cookbook: AI_Presentation_Architect)
 * Generates a structured multi-slide deck via sarvam-105b, translates if non-English,
 * and persists to study_presentations.
 */
export async function generatePresentationDeck(
  input: PresentationRequest,
  userId: string,
  onProgress?: (message: string) => void,
): Promise<PresentationDeck> {
  const usageContext: UsageContext = {
    feature: "studio.presentation",
    userId,
    details: `${input.language}: ${input.topic.slice(0, 60)}`,
  };

  onProgress?.(
    `Drafting ${input.slideCount} slides on "${input.topic}" with Sarvam 105B...`,
  );

  const systemPrompt = [
    `You are an expert educational presentation architect for Class ${input.gradeLevel} students.`,
    `Generate a ${input.slideCount}-slide presentation on the topic: "${input.topic}".`,
    'Return ONLY a valid JSON array of slide objects (no markdown fences). Each object must have: "title" (short slide heading), "bullets" (array of 3-4 concise bullet strings), "speakerNotes" (2-3 spoken teacher sentences explaining the slide), "visualHint" (short emoji or diagram idea).',
  ].join(" ");

  const raw = await generateChatCompletion({
    systemPrompt,
    userPrompt: `Topic: ${input.topic}. Create ${input.slideCount} engaging slides.`,
    temperature: 0.35,
    maxTokens: 2400,
    model: "sarvam-105b",
    usageContext,
  });

  const parsedArr = raw ? extractJsonArrayFromLlm(raw) : null;
  let slides: PresentationSlide[] = (parsedArr ?? [])
    .slice(0, input.slideCount)
    .map((item, idx) => {
      const rawBullets = Array.isArray(item.bullets)
        ? item.bullets.map(String).filter(Boolean)
        : typeof item.content === "string"
          ? item.content
              .split("\n")
              .map((s) => s.replace(/^[-•*]\s*/, "").trim())
              .filter(Boolean)
          : ["Key concept overview", "Real-world example", "Quick summary"];

      return {
        index: idx,
        title: String(item.title ?? `Slide ${idx + 1}`),
        bullets:
          rawBullets.length > 0 ? rawBullets.slice(0, 4) : ["Key takeaway"],
        speakerNotes: String(item.speakerNotes ?? item.title ?? ""),
        visualHint: item.visualHint ? String(item.visualHint) : undefined,
        accentColor: SLIDE_ACCENTS[idx % SLIDE_ACCENTS.length] ?? "#6C3BF5",
        audioUrl: null,
      };
    });

  if (slides.length === 0) {
    slides = Array.from({ length: input.slideCount }, (_, idx) => ({
      index: idx,
      title: idx === 0 ? input.topic : `${input.topic} — Part ${idx + 1}`,
      bullets: [
        `Core idea ${idx + 1} explained simply`,
        "Everyday example from Indian life",
        "Key point to remember for exams",
      ],
      speakerNotes: `Let's explore part ${idx + 1} of ${input.topic} together.`,
      visualHint: "📘",
      accentColor: SLIDE_ACCENTS[idx % SLIDE_ACCENTS.length] ?? "#6C3BF5",
      audioUrl: null,
    }));
  }

  const targetLang = mapLanguageToSarvam(input.language);
  if (targetLang !== "en-IN") {
    onProgress?.(`Translating ${slides.length} slides into ${targetLang}...`);
    slides = await Promise.all(
      slides.map(async (slide) => {
        const [tTitle, tNotes, tBullets] = await Promise.all([
          translateWithMayura({
            text: slide.title,
            targetLanguage: targetLang,
            usageContext,
          }),
          translateWithMayura({
            text: slide.speakerNotes,
            targetLanguage: targetLang,
            usageContext,
          }),
          Promise.all(
            slide.bullets.map((b) =>
              translateWithMayura({
                text: b,
                targetLanguage: targetLang,
                usageContext,
              }),
            ),
          ),
        ]);
        return {
          ...slide,
          title: tTitle.translatedText,
          speakerNotes: tNotes.translatedText,
          bullets: tBullets.map((b) => b.translatedText),
        };
      }),
    );
  }

  onProgress?.("Saving presentation deck...");
  const [inserted] = await db
    .insert(studyPresentations)
    .values({
      userId,
      topic: input.topic,
      languageCode: targetLang,
      slideCount: slides.length,
      slidesJson: slides,
    })
    .returning();

  return {
    id: inserted?.id ?? crypto.randomUUID(),
    topic: input.topic,
    language: targetLang,
    slideCount: slides.length,
    slides,
    provider: parsedArr ? "sarvam" : "mock",
    createdAt: inserted?.createdAt?.toISOString(),
  };
}

export async function listPresentationsForUser(userId: string) {
  return db
    .select()
    .from(studyPresentations)
    .where(eq(studyPresentations.userId, userId))
    .orderBy(desc(studyPresentations.createdAt))
    .limit(20);
}

export async function narratePresentationSlide(params: {
  deckId: string;
  slideIndex: number;
  userId: string;
}) {
  const [deck] = await db
    .select()
    .from(studyPresentations)
    .where(
      and(
        eq(studyPresentations.id, params.deckId),
        eq(studyPresentations.userId, params.userId),
      ),
    );
  if (!deck) {
    throw new Error("Presentation not found");
  }

  const slides = [...(deck.slidesJson ?? [])];
  const slide = slides[params.slideIndex];
  if (!slide) {
    throw new Error("Slide not found");
  }

  if (slide.audioUrl) {
    return {
      audioUrl: slide.audioUrl,
      slideIndex: params.slideIndex,
      cached: true,
    };
  }

  const spoken = `${slide.title}\n\n\n${slide.speakerNotes || slide.bullets.join(". ")}`;
  const tts = await synthesizeSpeech({
    text: spoken.slice(0, 480),
    language: deck.languageCode,
    speaker: "guru",
    usageContext: {
      feature: "studio.presentation_tts",
      userId: params.userId,
      details: `${deck.id}#${params.slideIndex}`,
    },
  });

  let audioUrl: string | null = null;
  if (tts.audioBuffer.byteLength > 0) {
    const key = `studio/presentations/${deck.id}/slide-${params.slideIndex}.wav`;
    const stored = await putMediaObject(key, tts.audioBuffer, tts.contentType);
    audioUrl = stored.url;
  }

  slides[params.slideIndex] = { ...slide, audioUrl };
  await db
    .update(studyPresentations)
    .set({ slidesJson: slides })
    .where(eq(studyPresentations.id, deck.id));

  return { audioUrl, slideIndex: params.slideIndex, cached: false };
}
