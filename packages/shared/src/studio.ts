import { z } from "zod";
import { GraphSeriesSchema } from "./whiteboard.js";

export const ChartTypeSchema = z.enum([
  "bar",
  "line",
  "scatter",
  "pie",
  "stacked_bar",
  "area",
]);

export type ChartType = z.infer<typeof ChartTypeSchema>;

export const GraphSpecSchema = z
  .object({
    chart_type: ChartTypeSchema,
    title: z.string().default(""),
    x_label: z.string().default(""),
    y_label: z.string().default(""),
    labels: z.array(z.union([z.string(), z.number().finite()])).min(1),
    series: z.array(GraphSeriesSchema).min(1),
  })
  .superRefine((data, ctx) => {
    for (const s of data.series) {
      if (s.values.length !== data.labels.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Series "${s.name}" has ${s.values.length} values, expected ${data.labels.length} to match labels.`,
        });
      }
    }

    if (data.chart_type === "scatter") {
      const allNumeric = data.labels.every((lbl) => {
        if (typeof lbl === "number") return Number.isFinite(lbl);
        const parsed = Number(lbl);
        return lbl.trim() !== "" && Number.isFinite(parsed);
      });
      if (!allNumeric) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Scatter chart labels must be numeric x-axis values.",
        });
      }
    }

    if (data.chart_type === "pie") {
      if (data.series.length !== 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Pie charts require exactly one data series.",
        });
      } else {
        const vals = data.series[0].values;
        if (vals.some((v) => v < 0) || vals.reduce((a, b) => a + b, 0) <= 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message:
              "Pie chart values must be non-negative with a positive sum.",
          });
        }
      }
    }
  });

export type GraphSpec = z.infer<typeof GraphSpecSchema>;

export const ExplainModeSchema = z.enum(["simple", "doubt", "long"]);
export type ExplainMode = z.infer<typeof ExplainModeSchema>;

export const DocumentPageSchema = z.object({
  id: z.string().uuid(),
  documentId: z.string().uuid(),
  pageNumber: z.number().int().positive(),
  extractedText: z.string(),
  explanations: z.record(z.string(), z.unknown()).optional(),
});
export type DocumentPage = z.infer<typeof DocumentPageSchema>;

export const DocumentIngestSchema = z.object({
  filename: z.string().min(1).max(240),
  mimeType: z.string().min(1),
  fileBase64: z.string().min(1),
  language: z.string().default("en-IN"),
});
export type DocumentIngest = z.infer<typeof DocumentIngestSchema>;

export const DoubtRequestSchema = z.object({
  question: z.string().max(2000).optional(),
  audioBase64: z.string().optional(),
  imageBase64: z.string().optional(),
  language: z.string().default("auto"),
  gradeLevel: z.number().int().min(1).max(12).default(6),
});

export type DoubtRequest = z.infer<typeof DoubtRequestSchema>;

export const DoubtResponseSchema = z.object({
  questionText: z.string(),
  detectedLanguage: z.string(),
  targetLanguage: z.string(),
  explanation: z.string(),
  analogy: z.string().optional(),
  practiceQuestions: z.array(z.string()).default([]),
  romanizedText: z.string().nullable().optional(),
  audioUrl: z.string().nullable().optional(),
  provider: z.enum(["sarvam", "mock"]),
});

export type DoubtResponse = z.infer<typeof DoubtResponseSchema>;

export const PresentationSlideSchema = z.object({
  index: z.number().int().min(0),
  title: z.string(),
  bullets: z.array(z.string()).min(1),
  speakerNotes: z.string().default(""),
  visualHint: z.string().optional(),
  accentColor: z.string().default("#6C3BF5"),
  audioUrl: z.string().nullable().optional(),
});

export type PresentationSlide = z.infer<typeof PresentationSlideSchema>;

export const PresentationRequestSchema = z.object({
  topic: z.string().min(3).max(400),
  slideCount: z.number().int().min(2).max(10).default(5),
  language: z.string().default("en-IN"),
  gradeLevel: z.number().int().min(1).max(12).default(6),
});

export type PresentationRequest = z.infer<typeof PresentationRequestSchema>;

export const PresentationDeckSchema = z.object({
  id: z.string(),
  topic: z.string(),
  language: z.string(),
  slideCount: z.number().int().min(1),
  slides: z.array(PresentationSlideSchema),
  provider: z.enum(["sarvam", "mock"]),
  createdAt: z.string().optional(),
});

export type PresentationDeck = z.infer<typeof PresentationDeckSchema>;
