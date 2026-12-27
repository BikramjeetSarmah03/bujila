import { SUPPORTED_LANGUAGES } from "@bujila/shared";
import { SarvamAIClient } from "sarvamai";
import { env } from "../env.js";
import { type UsageContext, recordAiUsage } from "./usage-logger.js";

const UNSAFE_PATTERNS = [
  /\b(suicide|self-harm|kill myself|bomb|weapon|porn|nsfw|drugs)\b/i,
];

export function isAgeSafeText(text: string): boolean {
  return !UNSAFE_PATTERNS.some((pattern) => pattern.test(text));
}

export function getSarvamClient(): SarvamAIClient | null {
  if (!env.SARVAM_API_KEY) return null;
  return new SarvamAIClient({ apiSubscriptionKey: env.SARVAM_API_KEY });
}

export interface TtsResult {
  audioBuffer: Buffer;
  contentType: string;
  extension: "wav" | "mp3";
  provider: "sarvam" | "mock";
}

function formatExpressiveSpeechText(raw: string): string {
  return raw
    .trim()
    .replace(/([.!?।])\s+/g, "$1\n\n\n")
    .replace(/—\s*/g, ", ")
    .slice(0, 2500);
}

/**
 * Generates speech using Sarvam Bulbul TTS (`bulbul:v3`) across 10+ Indian languages,
 * or a valid silent WAV placeholder in local dev when `SARVAM_API_KEY` is not configured.
 */
export async function synthesizeSpeech(params: {
  text: string;
  language?: string;
  speaker?: "guru" | "pip";
  usageContext?: UsageContext;
}): Promise<TtsResult> {
  const languageCode = mapLanguageToSarvam(params.language ?? "en-IN");
  const speakerName = params.speaker === "pip" ? "suhani" : "advait";
  const startedAt = Date.now();
  const textSlice = formatExpressiveSpeechText(params.text);
  const chars = textSlice.length;

  if (env.SARVAM_API_KEY) {
    try {
      const callBulbul = async (langCode: string) =>
        fetch(`${env.SARVAM_API_BASE_URL}/text-to-speech`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "api-subscription-key": env.SARVAM_API_KEY,
          },
          body: JSON.stringify({
            text: textSlice,
            target_language_code: langCode,
            speaker: speakerName,
            model: "bulbul:v3",
            pace: 0.98,
            temperature: 0.85,
            speech_sample_rate: 24000,
          }),
        });

      let response = await callBulbul(languageCode);
      // Assamese (as-IN) may require beta access on bulbul:v3; fall back to bn-IN (shared Eastern Nagari script)
      if (response.status === 400 && languageCode === "as-IN") {
        response = await callBulbul("bn-IN");
      }

      if (response.ok) {
        const data = (await response.json()) as { audios?: string[] };
        if (data.audios?.[0]) {
          await recordAiUsage({
            provider: "sarvam",
            product: "bulbul:v3",
            model: "bulbul:v3",
            charactersUsed: chars,
            latencyMs: Date.now() - startedAt,
            status: "success",
            usageContext: params.usageContext,
          });
          return {
            audioBuffer: Buffer.from(data.audios[0], "base64"),
            contentType: "audio/wav",
            extension: "wav",
            provider: "sarvam",
          };
        }
      } else {
        console.warn(
          `[Sarvam Bulbul TTS] HTTP ${response.status}:`,
          await response.text().catch(() => ""),
        );
      }
      await recordAiUsage({
        provider: "sarvam",
        product: "bulbul:v3",
        model: "bulbul:v3",
        charactersUsed: chars,
        latencyMs: Date.now() - startedAt,
        status: response.status === 402 ? "quota_exhausted" : "error",
        usageContext: params.usageContext,
      });
    } catch (err) {
      console.warn("[Sarvam Bulbul TTS] Falling back to local audio:", err);
      await recordAiUsage({
        provider: "sarvam",
        product: "bulbul:v3",
        model: "bulbul:v3",
        charactersUsed: chars,
        latencyMs: Date.now() - startedAt,
        status: "error",
        usageContext: params.usageContext,
      });
    }
  }

  return {
    audioBuffer: createSilentWavBuffer(1500),
    contentType: "audio/wav",
    extension: "wav",
    provider: "mock",
  };
}

/**
 * Transcribes learner speech using Sarvam Saaras STT (`saaras:v2`).
 */
export async function transcribeSpeech(params: {
  audioBuffer: Buffer;
  mimeType: string;
  language?: string;
  usageContext?: UsageContext;
}): Promise<{ transcript: string; provider: "sarvam" | "mock" }> {
  const startedAt = Date.now();
  if (env.SARVAM_API_KEY) {
    try {
      const ext =
        params.mimeType.includes("m4a") || params.mimeType.includes("mp4")
          ? "m4a"
          : params.mimeType.includes("webm")
            ? "webm"
            : params.mimeType.includes("ogg")
              ? "ogg"
              : "wav";
      const form = new FormData();
      const blob = new Blob([new Uint8Array(params.audioBuffer)], {
        type: params.mimeType || `audio/${ext}`,
      });
      form.append("file", blob, `voice.${ext}`);
      form.append("model", "saaras:v3");
      form.append(
        "language_code",
        mapLanguageToSarvam(params.language ?? "en-IN"),
      );

      const response = await fetch(
        `${env.SARVAM_API_BASE_URL}/speech-to-text`,
        {
          method: "POST",
          headers: {
            "api-subscription-key": env.SARVAM_API_KEY,
          },
          body: form,
        },
      );

      if (response.ok) {
        const data = (await response.json()) as { transcript?: string };
        if (data.transcript) {
          await recordAiUsage({
            provider: "sarvam",
            product: "saaras:v2",
            model: "saaras:v3",
            charactersUsed: data.transcript.length,
            latencyMs: Date.now() - startedAt,
            status: "success",
            usageContext: params.usageContext,
          });
          return { transcript: data.transcript, provider: "sarvam" };
        }
      } else {
        console.warn(
          `[Sarvam Saaras STT] HTTP ${response.status}:`,
          await response.text().catch(() => ""),
        );
      }
      await recordAiUsage({
        provider: "sarvam",
        product: "saaras:v2",
        model: "saaras:v2",
        latencyMs: Date.now() - startedAt,
        status: "error",
        usageContext: params.usageContext,
      });
    } catch (err) {
      console.warn("[Sarvam Saaras STT] Falling back:", err);
      await recordAiUsage({
        provider: "sarvam",
        product: "saaras:v2",
        model: "saaras:v2",
        latencyMs: Date.now() - startedAt,
        status: "error",
        usageContext: params.usageContext,
      });
    }
    return {
      transcript: "",
      provider: "sarvam",
    };
  }

  return {
    transcript: "Why does ice float even though it is solid water?",
    provider: "mock",
  };
}

/**
 * Calls Sarvam 105B / Token Factory chat completion (with OpenAI fallback if configured).
 */
export async function generateChatCompletion(params: {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
  model?: "sarvam-105b" | "sarvam-m";
  usageContext?: UsageContext;
}): Promise<string | null> {
  const startedAt = Date.now();
  const modelName = params.model ?? "sarvam-105b";

  if (env.SARVAM_API_KEY) {
    try {
      const response = await fetch(
        `${env.SARVAM_API_BASE_URL}/v1/chat/completions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${env.SARVAM_API_KEY}`,
          },
          body: JSON.stringify({
            model: modelName,
            messages: [
              { role: "system", content: params.systemPrompt },
              { role: "user", content: params.userPrompt },
            ],
            temperature: params.temperature ?? 0.3,
            max_tokens: Math.max(800, params.maxTokens ?? 800),
          }),
        },
      );
      if (response.ok) {
        const data = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          usage?: {
            prompt_tokens?: number;
            completion_tokens?: number;
            total_tokens?: number;
          };
        };
        const content = data.choices?.[0]?.message?.content?.trim();
        const inputTokens =
          data.usage?.prompt_tokens ??
          Math.ceil(
            (params.systemPrompt.length + params.userPrompt.length) / 4,
          );
        const outputTokens =
          data.usage?.completion_tokens ??
          Math.ceil((content?.length ?? 0) / 4);
        await recordAiUsage({
          provider: "sarvam",
          product: "sarvam-105b",
          model: modelName,
          inputTokens,
          outputTokens,
          totalTokens: data.usage?.total_tokens ?? inputTokens + outputTokens,
          latencyMs: Date.now() - startedAt,
          status: content ? "success" : "error",
          usageContext: params.usageContext,
        });
        if (content) return content;
      } else {
        await recordAiUsage({
          provider: "sarvam",
          product: "sarvam-105b",
          model: modelName,
          latencyMs: Date.now() - startedAt,
          status: "error",
          usageContext: params.usageContext,
        });
      }
    } catch (err) {
      console.warn("[Sarvam 105B] Error:", err);
      await recordAiUsage({
        provider: "sarvam",
        product: "sarvam-105b",
        model: modelName,
        latencyMs: Date.now() - startedAt,
        status: "error",
        usageContext: params.usageContext,
      });
    }
  }

  if (env.OPENAI_API_KEY) {
    try {
      const response = await fetch(
        "https://api.openai.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${env.OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: [
              { role: "system", content: params.systemPrompt },
              { role: "user", content: params.userPrompt },
            ],
            temperature: params.temperature ?? 0.3,
            max_tokens: Math.max(800, params.maxTokens ?? 800),
          }),
        },
      );
      if (response.ok) {
        const data = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          usage?: {
            prompt_tokens?: number;
            completion_tokens?: number;
            total_tokens?: number;
          };
        };
        const content = data.choices?.[0]?.message?.content?.trim();
        await recordAiUsage({
          provider: "openai",
          product: "gpt-4o-mini",
          model: "gpt-4o-mini",
          inputTokens: data.usage?.prompt_tokens ?? 0,
          outputTokens: data.usage?.completion_tokens ?? 0,
          totalTokens: data.usage?.total_tokens ?? 0,
          latencyMs: Date.now() - startedAt,
          status: content ? "success" : "error",
          usageContext: params.usageContext,
        });
        if (content) return content;
      }
    } catch (err) {
      console.warn("[OpenAI Chat] Error:", err);
    }
  }

  return null;
}

/**
 * Streams Sarvam 105B chat completion tokens via HTTP SSE (`stream: true`)
 * and calls `onToken` as each content delta arrives.
 */
export async function streamChatCompletion(params: {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
  model?: "sarvam-105b" | "sarvam-m";
  usageContext?: UsageContext;
  onToken: (delta: string) => void;
}): Promise<string | null> {
  const startedAt = Date.now();
  const modelName = params.model ?? "sarvam-105b";
  if (!env.SARVAM_API_KEY) return null;

  try {
    const response = await fetch(
      `${env.SARVAM_API_BASE_URL}/v1/chat/completions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.SARVAM_API_KEY}`,
        },
        body: JSON.stringify({
          model: modelName,
          messages: [
            { role: "system", content: params.systemPrompt },
            { role: "user", content: params.userPrompt },
          ],
          temperature: params.temperature ?? 0.35,
          max_tokens: Math.max(800, params.maxTokens ?? 900),
          stream: true,
        }),
      },
    );

    if (!response.ok || !response.body) {
      await recordAiUsage({
        provider: "sarvam",
        product: "sarvam-105b",
        model: modelName,
        latencyMs: Date.now() - startedAt,
        status: "error",
        usageContext: params.usageContext,
      });
      return null;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullText = "";
    let usage: {
      prompt_tokens?: number;
      completion_tokens?: number;
      total_tokens?: number;
    } = {};

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const parsed = JSON.parse(payload) as {
            choices?: Array<{ delta?: { content?: string } }>;
            usage?: {
              prompt_tokens?: number;
              completion_tokens?: number;
              total_tokens?: number;
            };
          };
          if (parsed.usage) usage = parsed.usage;
          const delta = parsed.choices?.[0]?.delta?.content;
          if (delta) {
            fullText += delta;
            params.onToken(delta);
          }
        } catch {
          // Ignore partial SSE JSON
        }
      }
    }

    const inputTokens =
      usage.prompt_tokens ??
      Math.ceil((params.systemPrompt.length + params.userPrompt.length) / 4);
    const outputTokens =
      usage.completion_tokens ?? Math.ceil(fullText.length / 4);
    await recordAiUsage({
      provider: "sarvam",
      product: "sarvam-105b",
      model: modelName,
      inputTokens,
      outputTokens,
      totalTokens: usage.total_tokens ?? inputTokens + outputTokens,
      latencyMs: Date.now() - startedAt,
      status: fullText ? "success" : "error",
      usageContext: params.usageContext,
    });
    return fullText.trim() || null;
  } catch (err) {
    console.warn("[Sarvam 105B Stream] Error:", err);
    return null;
  }
}

export function mapLanguageToSarvam(lang: string): string {
  const match = SUPPORTED_LANGUAGES.find(
    (l) => l.code.toLowerCase() === lang.toLowerCase(),
  );
  if (match) return match.code;
  const prefix = lang.toLowerCase().split("-")[0];
  const byPrefix = SUPPORTED_LANGUAGES.find((l) =>
    l.code.toLowerCase().startsWith(`${prefix}-`),
  );
  return byPrefix?.code ?? "en-IN";
}

function createSilentWavBuffer(durationMs: number): Buffer {
  const sampleRate = 16000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const numSamples = Math.floor((sampleRate * durationMs) / 1000);
  const dataSize = numSamples * numChannels * (bitsPerSample / 8);
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * numChannels * (bitsPerSample / 8), 28);
  buffer.writeUInt16LE(numChannels * (bitsPerSample / 8), 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  return buffer;
}
