import { db } from "../db/index.js";
import { aiUsageLogs } from "../db/schema.js";

export interface UsageContext {
  feature?: string;
  userId?: string;
  episodeId?: string;
  details?: string;
}

/**
 * Estimates INR cost using published Sarvam AI Pay-as-you-go rates:
 * - Sarvam-105B: ₹10 / 1M input tokens, ₹25 / 1M output tokens
 * - Bulbul TTS: ₹3 / 1,000 characters
 * - Mayura Translate: ₹2 / 1,000 characters
 * - Document AI: ₹5 / 1,000 characters
 * - Saaras STT / Dictate: ~₹0.49 / min (~₹0.05 per short utterance if duration unknown)
 */
export function estimateSarvamCostInr(params: {
  product: string;
  inputTokens: number;
  outputTokens: number;
  charactersUsed: number;
}): number {
  const { product, inputTokens, outputTokens, charactersUsed } = params;
  if (product === "sarvam-105b" || product === "sarvam-prism") {
    return inputTokens * 0.00001 + outputTokens * 0.000025;
  }
  if (product === "bulbul:v2" || product === "bulbul:v3") {
    return (charactersUsed / 1000) * 3.0;
  }
  if (product === "mayura:v1") {
    return (charactersUsed / 1000) * 2.0;
  }
  if (product === "document-ai") {
    return (charactersUsed / 1000) * 5.0;
  }
  if (product === "saaras:v2" || product === "dictate") {
    return Math.max(0.05, (charactersUsed / 1000) * 0.49);
  }
  return inputTokens * 0.000012 + outputTokens * 0.000048;
}

export async function recordAiUsage(params: {
  provider: "sarvam" | "openai" | "fallback";
  product:
    | "sarvam-105b"
    | "bulbul:v2"
    | "bulbul:v3"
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
  costInr?: number;
  latencyMs?: number;
  status: "success" | "fallback" | "error" | "quota_exhausted";
  usageContext?: UsageContext;
}) {
  try {
    const inputTokens = params.inputTokens ?? 0;
    const outputTokens = params.outputTokens ?? 0;
    const totalTokens = params.totalTokens ?? inputTokens + outputTokens;
    const charactersUsed = params.charactersUsed ?? 0;

    const costInr =
      params.costInr ??
      Number(
        estimateSarvamCostInr({
          product: params.product,
          inputTokens,
          outputTokens,
          charactersUsed,
        }).toFixed(6),
      );
    // Sarvam prepaid credits are denominated 1:1 in ₹
    const computedCredits = params.creditsUsed ?? costInr;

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
      costInr,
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
