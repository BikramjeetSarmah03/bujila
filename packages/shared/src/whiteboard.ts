import { z } from "zod";

/**
 * Deterministic visual blocks rendered on the synchronized whiteboard.
 * Coordinates use a normalized 1000 x 600 virtual canvas so mobile SVG and
 * web admin preview render identically at any screen size.
 */
export const WhiteboardPointSchema = z.object({
  x: z.number().min(0).max(1000),
  y: z.number().min(0).max(600),
});

export const WhiteboardBlockBase = z.object({
  id: z.string(),
  appearAtMs: z.number().int().min(0),
  durationMs: z.number().int().min(100).default(800),
  color: z.string().default("#1E293B"),
});

export const TitleBlockSchema = WhiteboardBlockBase.extend({
  type: z.literal("title"),
  x: z.number(),
  y: z.number(),
  text: z.string(),
  fontSize: z.number().default(34),
});

export const TextBlockSchema = WhiteboardBlockBase.extend({
  type: z.literal("text"),
  x: z.number(),
  y: z.number(),
  text: z.string(),
  fontSize: z.number().default(24),
  maxWidth: z.number().default(420),
});

export const FormulaBlockSchema = WhiteboardBlockBase.extend({
  type: z.literal("formula"),
  x: z.number(),
  y: z.number(),
  text: z.string(),
  boxColor: z.string().default("#FEF3C7"),
});

export const DiagramShapeSchema = WhiteboardBlockBase.extend({
  type: z.literal("diagram"),
  shape: z.enum([
    "rect",
    "circle",
    "beaker",
    "molecule_grid",
    "ice_cube",
    "water_level",
  ]),
  x: z.number(),
  y: z.number(),
  width: z.number().default(140),
  height: z.number().default(140),
  fill: z.string().optional(),
  label: z.string().optional(),
});

export const ArrowBlockSchema = WhiteboardBlockBase.extend({
  type: z.literal("arrow"),
  from: WhiteboardPointSchema,
  to: WhiteboardPointSchema,
  label: z.string().optional(),
});

export const HighlightBlockSchema = WhiteboardBlockBase.extend({
  type: z.literal("highlight"),
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
  fill: z.string().default("rgba(250, 204, 21, 0.35)"),
});

export const CalloutBlockSchema = WhiteboardBlockBase.extend({
  type: z.literal("callout"),
  x: z.number(),
  y: z.number(),
  text: z.string(),
  tone: z.enum(["info", "tip", "warning"]).default("tip"),
});

export const KanaRowBlockSchema = WhiteboardBlockBase.extend({
  type: z.literal("kanaRow"),
  items: z.array(z.string()),
});

export const StrokeOrderBlockSchema = WhiteboardBlockBase.extend({
  type: z.literal("strokeOrder"),
  kana: z.string(),
  strokeCount: z.number().int().min(1),
  romaji: z.string().optional(),
  meaning: z.string().optional(),
});

export const FractionCircleBlockSchema = WhiteboardBlockBase.extend({
  type: z.literal("fractionCircle"),
  cx: z.number().default(500),
  cy: z.number().default(300),
  radius: z.number().default(150),
  parts: z.number().int().min(1),
  shaded: z.number().int().min(0),
  unequal: z.boolean().default(false),
  label: z.string().optional(),
});

export const FractionStripsBlockSchema = WhiteboardBlockBase.extend({
  type: z.literal("fractionStrips"),
  denominators: z.array(z.number().int().min(1)),
});

export const GraphSeriesSchema = z.object({
  name: z.string(),
  values: z.array(z.number().finite()).min(1),
  color: z
    .string()
    .regex(/^(?:#[0-9a-fA-F]{6}|[a-zA-Z]{1,25})$/)
    .optional(),
});

export const GraphBlockSchema = WhiteboardBlockBase.extend({
  type: z.literal("graph"),
  chartType: z.enum(["bar", "line", "scatter", "pie", "stacked_bar", "area"]),
  title: z.string().default(""),
  xLabel: z.string().default(""),
  yLabel: z.string().default(""),
  labels: z.array(z.union([z.string(), z.number().finite()])).min(1),
  series: z.array(GraphSeriesSchema).min(1),
});

export const WhiteboardBlockSchema = z.discriminatedUnion("type", [
  TitleBlockSchema,
  TextBlockSchema,
  FormulaBlockSchema,
  DiagramShapeSchema,
  ArrowBlockSchema,
  HighlightBlockSchema,
  CalloutBlockSchema,
  KanaRowBlockSchema,
  StrokeOrderBlockSchema,
  FractionCircleBlockSchema,
  FractionStripsBlockSchema,
  GraphBlockSchema,
]);

export type WhiteboardBlock = z.infer<typeof WhiteboardBlockSchema>;

export const CaptionCueSchema = z.object({
  startMs: z.number().int().min(0),
  endMs: z.number().int().min(0),
  text: z.string(),
});

export type CaptionCue = z.infer<typeof CaptionCueSchema>;

/**
 * Computes stroke reveal progress [0, 1] for a block at a given playback timestamp.
 */
export function getBlockProgress(
  block: WhiteboardBlock,
  currentMs: number,
): number {
  if (currentMs < block.appearAtMs) return 0;
  const elapsed = currentMs - block.appearAtMs;
  if (elapsed >= block.durationMs) return 1;
  return Math.max(0, Math.min(1, elapsed / block.durationMs));
}
