import { GraphSpecSchema } from "@bujila/shared";
import { describe, expect, it } from "vitest";
import {
  detectIndicScript,
  extractJsonArrayFromLlm,
  extractJsonFromLlm,
  graphSpecToWhiteboardBlock,
} from "./cookbook-services.js";

describe("GraphSpecSchema & cookbook helpers", () => {
  it("validates a valid bar chart spec and converts to WhiteboardBlock", () => {
    const parsed = GraphSpecSchema.parse({
      chart_type: "bar",
      title: "Rainfall",
      x_label: "Month",
      y_label: "mm",
      labels: ["Jun", "Jul", "Aug"],
      series: [{ name: "Guwahati", values: [250, 340, 290], color: "#4F46E5" }],
    });
    const block = graphSpecToWhiteboardBlock(parsed);
    expect(block.type).toBe("graph");
    if (block.type === "graph") {
      expect(block.chartType).toBe("bar");
      expect(block.labels).toEqual(["Jun", "Jul", "Aug"]);
    }
  });

  it("rejects mismatched series and label lengths", () => {
    const res = GraphSpecSchema.safeParse({
      chart_type: "line",
      labels: ["A", "B", "C"],
      series: [{ name: "S1", values: [1, 2] }],
    });
    expect(res.success).toBe(false);
  });

  it("rejects negative values in pie charts", () => {
    const res = GraphSpecSchema.safeParse({
      chart_type: "pie",
      labels: ["A", "B"],
      series: [{ name: "Share", values: [70, -10] }],
    });
    expect(res.success).toBe(false);
  });

  it("rejects non-numeric labels in scatter charts", () => {
    const res = GraphSpecSchema.safeParse({
      chart_type: "scatter",
      labels: ["Jan", "Feb"],
      series: [{ name: "Points", values: [10, 20] }],
    });
    expect(res.success).toBe(false);
  });

  it("detects Indic scripts accurately", () => {
    expect(detectIndicScript("পানী কিয় বৰফ হয়?")).toBe("Bengali");
    expect(detectIndicScript("प्रकाश संश्लेषण क्या है?")).toBe("Devanagari");
    expect(detectIndicScript("Why does ice float?")).toBeNull();
  });

  it("extracts JSON from markdown fences or surrounding prose", () => {
    const raw =
      'Here is your chart:\n```json\n{"chart_type":"pie","labels":["A","B"],"series":[{"name":"S","values":[40,60]}]}\n```';
    const obj = extractJsonFromLlm<{ chart_type: string }>(raw);
    expect(obj?.chart_type).toBe("pie");
  });

  it("extracts presentation slide arrays while skipping prose brackets", () => {
    const raw =
      'Here are [5 slides] on Photosynthesis:\n```json\n[{"title":"Intro","bullets":["Light energy","Chlorophyll"]}]\n```';
    const arr = extractJsonArrayFromLlm(raw);
    expect(arr).toHaveLength(1);
    expect(arr?.[0]?.title).toBe("Intro");
  });
});
