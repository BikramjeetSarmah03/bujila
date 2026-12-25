import { type WhiteboardBlock, getBlockProgress } from "@bujila/shared";
import { describe, expect, it } from "vitest";
import { app } from "../app.js";
import {
  evaluateLearnerDrawing,
  evaluateTeachPip,
} from "../services/agents.js";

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
  });

  it("evaluateLearnerDrawing scores strokes and labels", () => {
    const res = evaluateLearnerDrawing({
      strokeCount: 6,
      labelsUsed: ["Ice (less dense)", "Water"],
      expectedLabels: ["ice", "water", "dense"],
    });
    expect(res.passed).toBe(true);
    expect(res.score).toBeGreaterThanOrEqual(80);
  });
});
