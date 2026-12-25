import { env } from "../env.js";

const UNSAFE_PATTERNS = [
  /\b(suicide|self-harm|kill myself|bomb|weapon|porn|nsfw|drugs)\b/i,
];

export function isAgeSafeText(text: string): boolean {
  return !UNSAFE_PATTERNS.some((pattern) => pattern.test(text));
}

export interface TtsResult {
  audioBuffer: Buffer;
  contentType: string;
  extension: "wav" | "mp3";
  provider: "sarvam" | "mock";
}

/**
 * Generates speech using Sarvam Bulbul TTS (`bulbul:v2`), or a valid silent WAV
 * placeholder in local dev when `SARVAM_API_KEY` is not configured.
 */
export async function synthesizeSpeech(params: {
  text: string;
  language?: string;
  speaker?: "guru" | "pip";
}): Promise<TtsResult> {
  const languageCode = mapLanguageToSarvam(params.language ?? "en-IN");
  const speakerName = params.speaker === "pip" ? "anushka" : "abhilash";

  if (env.SARVAM_API_KEY) {
    try {
      const response = await fetch(
        `${env.SARVAM_API_BASE_URL}/text-to-speech`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "api-subscription-key": env.SARVAM_API_KEY,
          },
          body: JSON.stringify({
            inputs: [params.text.slice(0, 500)],
            target_language_code: languageCode,
            speaker: speakerName,
            model: "bulbul:v2",
            enable_preprocessing: true,
          }),
        },
      );

      if (response.ok) {
        const data = (await response.json()) as { audios?: string[] };
        if (data.audios?.[0]) {
          return {
            audioBuffer: Buffer.from(data.audios[0], "base64"),
            contentType: "audio/wav",
            extension: "wav",
            provider: "sarvam",
          };
        }
      }
    } catch (err) {
      console.warn("[Sarvam TTS] Falling back to local audio:", err);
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
 * Transcribes learner speech using Sarvam Saarika STT.
 */
export async function transcribeSpeech(params: {
  audioBuffer: Buffer;
  mimeType: string;
  language?: string;
}): Promise<{ transcript: string; provider: "sarvam" | "mock" }> {
  if (env.SARVAM_API_KEY) {
    try {
      const form = new FormData();
      const blob = new Blob([new Uint8Array(params.audioBuffer)], {
        type: params.mimeType,
      });
      form.append("file", blob, "voice.wav");
      form.append("model", "saarika:v2");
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
          return { transcript: data.transcript, provider: "sarvam" };
        }
      }
    } catch (err) {
      console.warn("[Sarvam STT] Falling back:", err);
    }
  }

  return {
    transcript: "Why does ice float even though it is solid water?",
    provider: "mock",
  };
}

/**
 * Calls Sarvam-M chat completion (or OpenAI if configured, else deterministic null).
 */
export async function generateChatCompletion(params: {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
}): Promise<string | null> {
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
            model: "sarvam-m",
            messages: [
              { role: "system", content: params.systemPrompt },
              { role: "user", content: params.userPrompt },
            ],
            temperature: params.temperature ?? 0.3,
            max_tokens: params.maxTokens ?? 450,
          }),
        },
      );
      if (response.ok) {
        const data = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content?.trim();
        if (content) return content;
      }
    } catch (err) {
      console.warn("[Sarvam Chat] Error:", err);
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
            max_tokens: params.maxTokens ?? 450,
          }),
        },
      );
      if (response.ok) {
        const data = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content?.trim();
        if (content) return content;
      }
    } catch (err) {
      console.warn("[OpenAI Chat] Error:", err);
    }
  }

  return null;
}

function mapLanguageToSarvam(lang: string): string {
  const normalized = lang.toLowerCase();
  if (normalized.startsWith("hi")) return "hi-IN";
  if (normalized.startsWith("as")) return "as-IN";
  return "en-IN";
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
