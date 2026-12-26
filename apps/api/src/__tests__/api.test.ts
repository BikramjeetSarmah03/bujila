import {
  SUPPORTED_LANGUAGES,
  type WhiteboardBlock,
  getBlockProgress,
} from "@bujila/shared";
import { describe, expect, it } from "vitest";
import { app } from "../app.js";
import {
  evaluateLearnerDrawing,
  evaluateTeachPip,
} from "../services/agents.js";
import {
  evaluateWithPrism,
  parseDocumentWithSarvamVision,
  translateWithMayura,
} from "../services/sarvam-adapters.js";

describe("Bujila API & Core Logic", () => {
  it("GET /health returns ok", async () => {
    const res = await app.request("/health");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; service: string };
    expect(body.ok).toBe(true);
    expect(body.service).toBe("bujila-api");
  });

  it("GET /api/courses rejects unauthenticated requests with 401", async () => {
    const res = await app.request("/api/courses");
    expect(res.status).toBe(401);
  });

  it("GET /api/admin/overview rejects unauthenticated requests with 401", async () => {
    const res = await app.request("/api/admin/overview");
    expect(res.status).toBe(401);
  });

  it("Supports at least 10 Indian languages for Bulbul/Saaras/Mayura", () => {
    const indianLanguages = SUPPORTED_LANGUAGES.filter(
      (l) => l.code !== "en-IN",
    );
    expect(indianLanguages.length).toBeGreaterThanOrEqual(10);
  });

  it("Whiteboard getBlockProgress interpolates accurately across timestamps", () => {
    const block: WhiteboardBlock = {
      id: "b1",
      type: "title",
      x: 50,
      y: 50,
      text: "Hello",
      fontSize: 32,
      appearAtMs: 1000,
      durationMs: 1000,
      color: "#000000",
    };

    expect(getBlockProgress(block, 500)).toBe(0);
    expect(getBlockProgress(block, 1500)).toBe(0.5);
    expect(getBlockProgress(block, 2500)).toBe(1);
  });

  it("evaluateTeachPip passes strong explanations and flags missing concepts", async () => {
    const result = await evaluateTeachPip({
      episodeTitle: "Why Does Ice Float?",
      pipPrompt: "Why doesn't ice sink?",
      rubricKeywords: ["lattice", "space", "density", "expand"],
      explanationText:
        "When water freezes, molecules form an open lattice with extra empty space, so it expands and has lower density than liquid water.",
      language: "en-IN",
    });

    expect(result.passed).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(75);
    expect(result.coveredConcepts).toContain("lattice");
    expect(result.coveredConcepts).toContain("density");
  }, 20_000);

  it("evaluateLearnerDrawing scores strokes and labels", () => {
    const res = evaluateLearnerDrawing({
      strokeCount: 6,
      labelsUsed: ["Ice (less dense)", "Water"],
      expectedLabels: ["ice", "water", "dense"],
    });
    expect(res.passed).toBe(true);
    expect(res.score).toBeGreaterThanOrEqual(80);
  });

  it("Sarvam adapters (Mayura, Prism, Document AI) return structured results", async () => {
    const tr = await translateWithMayura({
      text: "Ice floats on water",
      sourceLanguage: "en-IN",
      targetLanguage: "as-IN",
    });
    expect(tr.translatedText).toContain("Ice floats on water");

    const prism = await evaluateWithPrism({
      topic: "Density",
      rubricKeywords: ["density", "volume"],
      explanationText: "Ice has larger volume so lower density.",
    });
    expect(prism.understood).toBe(true);
    expect(prism.confidence).toBeGreaterThan(0.5);

    const doc = await parseDocumentWithSarvamVision({
      prompt: "Find the density of an ice cube.",
      language: "en-IN",
    });
    expect(doc.stepByStepHints.length).toBeGreaterThan(0);
  }, 20_000);
});
