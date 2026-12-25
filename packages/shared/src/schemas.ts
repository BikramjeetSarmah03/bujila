import { z } from "zod";
import { CaptionCueSchema, WhiteboardBlockSchema } from "./whiteboard.js";

export const ReviewStatusSchema = z.enum([
  "draft",
  "in_review",
  "approved",
  "rejected",
]);
export type ReviewStatus = z.infer<typeof ReviewStatusSchema>;

export const EpisodeStageSchema = z.enum(["hook", "teach", "summary"]);
export type EpisodeStage = z.infer<typeof EpisodeStageSchema>;

export const OnboardingProfileInputSchema = z.object({
  displayName: z.string().min(1).max(60),
  classGrade: z.number().int().min(1).max(12),
  board: z.string().min(2).max(40),
  preferredLanguage: z.string().min(2).max(15),
  dailyGoalMinutes: z.number().int().min(5).max(60).default(10),
});
export type OnboardingProfileInput = z.infer<
  typeof OnboardingProfileInputSchema
>;

export const ParentalConsentInputSchema = z.object({
  parentName: z.string().min(2).max(80),
  parentContact: z.string().min(5).max(120),
  verificationMethod: z.enum(["email_otp", "phone_otp", "signed_checkbox"]),
  acceptedDpdpNotice: z.literal(true),
});
export type ParentalConsentInput = z.infer<typeof ParentalConsentInputSchema>;

export const RaiseHandRequestSchema = z.object({
  episodeId: z.string().uuid(),
  stepOrder: z.number().int().min(0),
  pausedAtMs: z.number().int().min(0),
  questionText: z.string().min(1).max(500),
  language: z.string().default("en-IN"),
  explainSimpler: z.boolean().default(false),
});
export type RaiseHandRequest = z.infer<typeof RaiseHandRequestSchema>;

export const RaiseHandResponseSchema = z.object({
  answerText: z.string(),
  audioUrl: z.string().nullable(),
  uncertain: z.boolean(),
  sourceNote: z.string().nullable(),
  latencyMs: z.number().int(),
  resumeAtMs: z.number().int(),
});
export type RaiseHandResponse = z.infer<typeof RaiseHandResponseSchema>;

export const TeachPipRequestSchema = z.object({
  episodeId: z.string().uuid(),
  explanationText: z.string().min(5).max(2000),
  language: z.string().default("en-IN"),
});
export type TeachPipRequest = z.infer<typeof TeachPipRequestSchema>;

export const TeachPipResponseSchema = z.object({
  score: z.number().int().min(0).max(100),
  passed: z.boolean(),
  pipReply: z.string(),
  coveredConcepts: z.array(z.string()),
  missingConcepts: z.array(z.string()),
  audioUrl: z.string().nullable(),
});
export type TeachPipResponse = z.infer<typeof TeachPipResponseSchema>;

export const LearnerDrawingRequestSchema = z.object({
  episodeId: z.string().uuid(),
  strokeCount: z.number().int().min(1),
  labelsUsed: z.array(z.string()).default([]),
  summaryText: z.string().max(300).optional(),
  svgPreview: z.string().max(50000).optional(),
});
export type LearnerDrawingRequest = z.infer<typeof LearnerDrawingRequestSchema>;

export const QuizSubmissionSchema = z.object({
  episodeId: z.string().uuid(),
  answers: z.array(
    z.object({
      questionId: z.string().uuid(),
      selectedIndex: z.number().int().min(0).max(5),
    }),
  ),
});
export type QuizSubmission = z.infer<typeof QuizSubmissionSchema>;

export const MistakeReportInputSchema = z.object({
  episodeId: z.string().uuid(),
  stepId: z.string().uuid().optional(),
  category: z.enum([
    "factual_error",
    "audio_sync",
    "unsafe_content",
    "language_issue",
    "other",
  ]),
  description: z.string().min(5).max(1000),
});
export type MistakeReportInput = z.infer<typeof MistakeReportInputSchema>;

export const GenerateEpisodeInputSchema = z.object({
  chapterId: z.string().uuid(),
  title: z.string().min(3).max(140),
  topic: z.string().min(3).max(200),
  classGrade: z.number().int().min(6).max(8).default(7),
  language: z.string().default("en-IN"),
  sourceRef: z.string().default("NCERT Class 7 Science"),
});
export type GenerateEpisodeInput = z.infer<typeof GenerateEpisodeInputSchema>;

export const EpisodeStepDtoSchema = z.object({
  id: z.string().uuid(),
  stepOrder: z.number().int(),
  stage: EpisodeStageSchema,
  title: z.string(),
  narrationText: z.string(),
  simplerText: z.string(),
  captions: z.array(CaptionCueSchema),
  whiteboardBlocks: z.array(WhiteboardBlockSchema),
  audioUrl: z.string().nullable(),
  durationMs: z.number().int(),
  language: z.string(),
  sourceRef: z.string(),
});
export type EpisodeStepDto = z.infer<typeof EpisodeStepDtoSchema>;
