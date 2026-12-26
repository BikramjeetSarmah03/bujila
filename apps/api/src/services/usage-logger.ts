import { db } from "../db/index.js";
import { aiUsageLogs } from "../db/schema.js";

export interface UsageContext {
  feature?: string;
  userId?: string;
  episodeId?: string;
  details?: string;
}

export async function recordAiUsage(params: {
  provider: "sarvam" | "openai" | "fallback";
  product:
    | "sarvam-105b"
    | "bulbul:v2"
    | "saaras:v2"
    | "mayura:v1"
    | "sarvam-prism"
    | "document-ai"
    | "dictate"
    | "gpt-4o-mini";
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  charactersUsed?: number;
  creditsUsed?: number;
  latencyMs?: number;
  status: "success" | "fallback" | "error";
  usageContext?: UsageContext;
}) {
  try {
    const inputTokens = params.inputTokens ?? 0;
    const outputTokens = params.outputTokens ?? 0;
    const totalTokens = params.totalTokens ?? inputTokens + outputTokens;
    const charactersUsed = params.charactersUsed ?? 0;

    // Transparent credit estimate if provider API doesn't return explicit credit field
    const computedCredits =
      params.creditsUsed ??
      Number(
        (
          inputTokens * 0.00001 +
          outputTokens * 0.00003 +
          charactersUsed * 0.000015
        ).toFixed(6),
      );

    await db.insert(aiUsageLogs).values({
      provider: params.provider,
      product: params.product,
      feature: params.usageContext?.feature ?? "general",
      model: params.model,
      inputTokens,
      outputTokens,
      totalTokens,
      charactersUsed,
      creditsUsed: computedCredits,
      latencyMs: params.latencyMs ?? 0,
      status: params.status,
      userId: params.usageContext?.userId ?? null,
      episodeId: params.usageContext?.episodeId ?? null,
      details: params.usageContext?.details?.slice(0, 240) ?? null,
    });
  } catch (err) {
    console.warn("[AI Usage Logger] Failed to record usage:", err);
  }
}
