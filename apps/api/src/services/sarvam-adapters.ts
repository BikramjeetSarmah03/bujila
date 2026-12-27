import { env } from "../env.js";
import {
  generateChatCompletion,
  getSarvamClient,
  mapLanguageToSarvam,
  synthesizeSpeech,
  transcribeSpeech,
} from "./sarvam.js";
import { type UsageContext, recordAiUsage } from "./usage-logger.js";

/**
 * Mayura / Sarvam Translate Adapter:
 * Translates lesson narration, captions, or notes into any of the 10+ Indian languages.
 */
export async function translateWithMayura(params: {
  text: string;
  sourceLanguage?: string;
  targetLanguage: string;
  usageContext?: UsageContext;
}): Promise<{ translatedText: string; provider: "sarvam" | "mock" }> {
  const source = mapLanguageToSarvam(params.sourceLanguage ?? "en-IN");
  const target = mapLanguageToSarvam(params.targetLanguage);
  if (source === target) {
    return { translatedText: params.text, provider: "mock" };
  }

  const startedAt = Date.now();
  const chars = params.text.slice(0, 1000).length;
  const client = getSarvamClient();
  if (client) {
    try {
      const modelToUse =
        target === "as-IN" ? "sarvam-translate:v1" : "mayura:v1";
      const res = await client.text.translate({
        input: params.text.slice(0, 1000),
        source_language_code: source as never,
        target_language_code: target as never,
        model: modelToUse as never,
      });
      if (res.translated_text) {
        await recordAiUsage({
          provider: "sarvam",
          product: "mayura:v1",
          model: modelToUse,
          charactersUsed: chars,
          latencyMs: Date.now() - startedAt,
          status: "success",
          usageContext: params.usageContext,
        });
        return { translatedText: res.translated_text, provider: "sarvam" };
      }
    } catch (err) {
      console.warn("[Sarvam Mayura Translate] Falling back:", err);
      await recordAiUsage({
        provider: "sarvam",
        product: "mayura:v1",
        model: "mayura:v1",
        charactersUsed: chars,
        latencyMs: Date.now() - startedAt,
        status: "error",
        usageContext: params.usageContext,
      });
    }
  }

  return {
    translatedText: `[${target}] ${params.text}`,
    provider: "mock",
  };
}

/**
 * Transliterates Indic script (Assamese, Hindi, Bengali, etc.) into Romanized Latin letters
 * so learners can read & pronounce it in English letters.
 */
export async function transliterateToRoman(params: {
  text: string;
  sourceLanguage: string;
  usageContext?: UsageContext;
}): Promise<string | null> {
  const mapped = mapLanguageToSarvam(params.sourceLanguage);
  if (mapped === "en-IN") return null;
  const inputSlice = params.text.slice(0, 1000);

  // Use Sarvam 105B for true Assamese Romanization (avoiding Bengali transliteration like "chhe")
  if (mapped === "as-IN") {
    const asRoman = await generateChatCompletion({
      systemPrompt:
        "You are an Assamese language expert. Transliterate the given Assamese text into natural everyday Romanized Assamese (e.g. 'কি কৰি আছা' -> 'ki kori asa', 'পানী' -> 'pani', 'ৰ' -> 'r', 'ৱ' -> 'w', 'চ/ছ' -> 's', 'শ/ষ/স' -> 'x/s'). Output ONLY the Romanized Assamese sentence, nothing else.",
      userPrompt: inputSlice,
      temperature: 0.1,
      maxTokens: 400,
      usageContext: params.usageContext,
    });
    if (asRoman) return asRoman;
  }

  const sourceCode = mapped === "as-IN" ? "bn-IN" : mapped;
  const startedAt = Date.now();

  if (env.SARVAM_API_KEY) {
    try {
      const response = await fetch(`${env.SARVAM_API_BASE_URL}/transliterate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-subscription-key": env.SARVAM_API_KEY,
        },
        body: JSON.stringify({
          input: inputSlice,
          source_language_code: sourceCode,
          target_language_code: "en-IN",
        }),
      });
      if (response.ok) {
        const data = (await response.json()) as {
          transliterated_text?: string;
        };
        if (data.transliterated_text) {
          await recordAiUsage({
            provider: "sarvam",
            product: "mayura:v1",
            model: "transliterate",
            charactersUsed: inputSlice.length,
            latencyMs: Date.now() - startedAt,
            status: "success",
            usageContext: params.usageContext,
          });
          return data.transliterated_text;
        }
      }
    } catch (err) {
      console.warn("[Sarvam Transliterate] Error:", err);
    }
  }
  return null;
}

/**
 * Sarvam Prism Decisions Adapter:
 * Evaluates yes/no + confidence probability for Teach Pip comprehension checks.
 */
export async function evaluateWithPrism(params: {
  topic: string;
  rubricKeywords: string[];
  explanationText: string;
  usageContext?: UsageContext;
}): Promise<{
  understood: boolean;
  confidence: number;
  provider: "sarvam" | "mock";
}> {
  const startedAt = Date.now();
  if (env.SARVAM_API_KEY) {
    try {
      const promptText = `Topic: ${params.topic}. Key concepts: ${params.rubricKeywords.join(", ")}. Student explanation: "${params.explanationText}". Did the student explain the core concept clearly?`;
      const response = await fetch(`${env.SARVAM_API_BASE_URL}/v1/decisions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-subscription-key": env.SARVAM_API_KEY,
        },
        body: JSON.stringify({
          prompt: promptText,
          options: ["yes", "no"],
        }),
      });
      if (response.ok) {
        const data = (await response.json()) as {
          decision?: string;
          probabilities?: Record<string, number>;
        };
        const yesProb =
          data.probabilities?.yes ?? (data.decision === "yes" ? 0.85 : 0.35);
        await recordAiUsage({
          provider: "sarvam",
          product: "sarvam-prism",
          model: "sarvam-prism",
          inputTokens: Math.ceil(promptText.length / 4),
          outputTokens: 8,
          latencyMs: Date.now() - startedAt,
          status: "success",
          usageContext: params.usageContext,
        });
        return {
          understood: yesProb >= 0.55,
          confidence: Number(yesProb.toFixed(2)),
          provider: "sarvam",
        };
      }
      await recordAiUsage({
        provider: "sarvam",
        product: "sarvam-prism",
        model: "sarvam-prism",
        latencyMs: Date.now() - startedAt,
        status: "error",
        usageContext: params.usageContext,
      });
    } catch (err) {
      console.warn("[Sarvam Prism] Falling back:", err);
      await recordAiUsage({
        provider: "sarvam",
        product: "sarvam-prism",
        model: "sarvam-prism",
        latencyMs: Date.now() - startedAt,
        status: "error",
        usageContext: params.usageContext,
      });
    }
  }

  const lower = params.explanationText.toLowerCase();
  const hits = params.rubricKeywords.filter((k) =>
    lower.includes(k.toLowerCase()),
  ).length;
  const ratio =
    params.rubricKeywords.length > 0 ? hits / params.rubricKeywords.length : 1;
  const confidence = Number(Math.min(0.98, 0.25 + ratio * 0.7).toFixed(2));
  return {
    understood: confidence >= 0.55,
    confidence,
    provider: "mock",
  };
}

/**
 * Document AI (Sarvam Vision) Adapter:
 * Parses NCERT textbook pages or student homework images into step-by-step hints.
 */
export async function parseDocumentWithSarvamVision(params: {
  prompt: string;
  imageBase64?: string;
  language?: string;
}): Promise<{
  extractedSummary: string;
  stepByStepHints: string[];
  provider: "sarvam" | "mock";
}> {
  if (env.SARVAM_API_KEY && params.imageBase64) {
    try {
      const response = await fetch(`${env.SARVAM_API_BASE_URL}/doc-ai/parse`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-subscription-key": env.SARVAM_API_KEY,
        },
        body: JSON.stringify({
          image: params.imageBase64,
          language_code: mapLanguageToSarvam(params.language ?? "en-IN"),
        }),
      });
      if (response.ok) {
        const data = (await response.json()) as { text?: string };
        if (data.text) {
          const hintReply = await generateChatCompletion({
            systemPrompt:
              "You are Bujila. Give 2 short step-by-step hints (never the final answer) for this student homework excerpt.",
            userPrompt: data.text,
            model: "sarvam-105b",
          });
          return {
            extractedSummary: data.text.slice(0, 300),
            stepByStepHints: hintReply
              ? hintReply.split("\n").filter(Boolean)
              : [
                  "Identify the key science concept first.",
                  "Compare mass and volume.",
                ],
            provider: "sarvam",
          };
        }
      }
    } catch (err) {
      console.warn("[Sarvam Document AI] Falling back:", err);
    }
  }

  return {
    extractedSummary: params.prompt,
    stepByStepHints: [
      "Step 1: Underline the known quantities and the core concept in the question.",
      "Step 2: Apply the NCERT definition (e.g., Density = Mass / Volume) before solving.",
    ],
    provider: "mock",
  };
}

/**
 * Dictate Adapter:
 * Converts long spoken student explanations into clean, punctuated text.
 */
export async function dictateLongExplanation(params: {
  audioBuffer: Buffer;
  mimeType: string;
  language?: string;
}): Promise<{ cleanText: string; provider: "sarvam" | "mock" }> {
  const stt = await transcribeSpeech(params);
  return {
    cleanText: stt.transcript.trim(),
    provider: stt.provider,
  };
}

/**
 * Voice Agents Connector:
 * Unified turn pipeline (Saaras STT -> Sarvam 105B -> Bulbul TTS) for live classroom voice.
 */
export async function runVoiceAgentTurn(params: {
  userText: string;
  language: string;
  context: string;
}): Promise<{
  replyText: string;
  audioBase64: string;
  provider: "sarvam" | "mock";
}> {
  const llm = await generateChatCompletion({
    systemPrompt: `You are Bujila, a friendly Indian school tutor. Reply in ${mapLanguageToSarvam(params.language)} in 2 short sentences.`,
    userPrompt: `Context: ${params.context}\nStudent: ${params.userText}`,
    model: "sarvam-105b",
  });
  const replyText = llm ?? `Great question! ${params.context.split(".")[0]}.`;
  const tts = await synthesizeSpeech({
    text: replyText,
    language: params.language,
    speaker: "guru",
  });
  return {
    replyText,
    audioBase64: tts.audioBuffer.toString("base64"),
    provider: tts.provider,
  };
}
