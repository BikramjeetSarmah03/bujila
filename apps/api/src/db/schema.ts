import type { CaptionCue, WhiteboardBlock } from "@bujila/shared";
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// ============================================================================
// Better Auth Core Tables
// ============================================================================

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  phoneNumber: text("phone_number").unique(),
  phoneNumberVerified: boolean("phone_number_verified").default(false),
  role: text("role").notNull().default("learner"), // learner | parent | reviewer | admin
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ============================================================================
// Learner & Parental Consent (DPDP Compliance)
// ============================================================================

export const learnerProfiles = pgTable("learner_profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  displayName: text("display_name").notNull(),
  classGrade: integer("class_grade").notNull().default(7),
  board: text("board").notNull().default("CBSE"),
  preferredLanguage: text("preferred_language").notNull().default("en-IN"),
  dailyGoalMinutes: integer("daily_goal_minutes").notNull().default(10),
  xp: integer("xp").notNull().default(0),
  streakDays: integer("streak_days").notNull().default(0),
  restPasses: integer("rest_passes").notNull().default(1),
  lastActiveDate: text("last_active_date"), // YYYY-MM-DD
  reducedMotion: boolean("reduced_motion").notNull().default(false),
  textOnlyMode: boolean("text_only_mode").notNull().default(false),
  dataSaver: boolean("data_saver").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const parentalConsents = pgTable("parental_consents", {
  id: uuid("id").defaultRandom().primaryKey(),
  learnerUserId: text("learner_user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  parentName: text("parent_name").notNull(),
  parentContact: text("parent_contact").notNull(),
  verificationMethod: text("verification_method").notNull(),
  status: text("status").notNull().default("verified"), // pending | verified | revoked
  consentedAt: timestamp("consented_at").notNull().defaultNow(),
});

// ============================================================================
// Curriculum & Content Pipeline
// ============================================================================

export const courses = pgTable("courses", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  subject: text("subject").notNull(), // Science, Maths
  classGrade: integer("class_grade").notNull(),
  board: text("board").notNull().default("CBSE"),
  description: text("description").notNull(),
  accentColor: text("accent_color").notNull().default("#4F46E5"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const chapters = pgTable("chapters", {
  id: uuid("id").defaultRandom().primaryKey(),
  courseId: uuid("course_id")
    .notNull()
    .references(() => courses.id, { onDelete: "cascade" }),
  slug: text("slug").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const episodes = pgTable("episodes", {
  id: uuid("id").defaultRandom().primaryKey(),
  chapterId: uuid("chapter_id")
    .notNull()
    .references(() => chapters.id, { onDelete: "cascade" }),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  storyHook: text("story_hook").notNull(),
  pipPrompt: text("pip_prompt").notNull(),
  pipRubricKeywords: jsonb("pip_rubric_keywords")
    .$type<string[]>()
    .notNull()
    .default([]),
  drawPrompt: text("draw_prompt").notNull(),
  drawExpectedLabels: jsonb("draw_expected_labels")
    .$type<string[]>()
    .notNull()
    .default([]),
  recapBullets: jsonb("recap_bullets").$type<string[]>().notNull().default([]),
  estimatedMinutes: integer("estimated_minutes").notNull().default(8),
  language: text("language").notNull().default("en-IN"),
  sourceRef: text("source_ref").notNull().default("NCERT Science"),
  reviewStatus: text("review_status").notNull().default("draft"), // draft | in_review | approved | rejected
  reviewerNotes: text("reviewer_notes"),
  reviewedBy: text("reviewed_by"),
  reviewedAt: timestamp("reviewed_at"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const episodeSteps = pgTable("episode_steps", {
  id: uuid("id").defaultRandom().primaryKey(),
  episodeId: uuid("episode_id")
    .notNull()
    .references(() => episodes.id, { onDelete: "cascade" }),
  stepOrder: integer("step_order").notNull(),
  stage: text("stage").notNull().default("teach"), // hook | teach | summary
  title: text("title").notNull(),
  narrationText: text("narration_text").notNull(),
  simplerText: text("simpler_text").notNull(),
  captionsJson: jsonb("captions_json")
    .$type<CaptionCue[]>()
    .notNull()
    .default([]),
  whiteboardJson: jsonb("whiteboard_json")
    .$type<WhiteboardBlock[]>()
    .notNull()
    .default([]),
  audioR2Key: text("audio_r2_key"),
  durationMs: integer("duration_ms").notNull().default(12000),
  language: text("language").notNull().default("en-IN"),
  sourceRef: text("source_ref").notNull().default("NCERT Science"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const quizQuestions = pgTable("quiz_questions", {
  id: uuid("id").defaultRandom().primaryKey(),
  episodeId: uuid("episode_id")
    .notNull()
    .references(() => episodes.id, { onDelete: "cascade" }),
  sortOrder: integer("sort_order").notNull().default(0),
  prompt: text("prompt").notNull(),
  optionsJson: jsonb("options_json").$type<string[]>().notNull(),
  correctIndex: integer("correct_index").notNull(),
  hint: text("hint").notNull(),
  explanation: text("explanation").notNull(),
});

// ============================================================================
// Learning Activity, Doubts, Teach Pip & Habits
// ============================================================================

export const episodeProgress = pgTable(
  "episode_progress",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    learnerUserId: text("learner_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    episodeId: uuid("episode_id")
      .notNull()
      .references(() => episodes.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("in_progress"), // in_progress | completed
    lastStepOrder: integer("last_step_order").notNull().default(0),
    pausedAtMs: integer("paused_at_ms").notNull().default(0),
    teachPipScore: integer("teach_pip_score"),
    quizScore: integer("quiz_score"),
    xpEarned: integer("xp_earned").notNull().default(0),
    completedAt: timestamp("completed_at"),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("episode_progress_user_ep_idx").on(
      t.learnerUserId,
      t.episodeId,
    ),
  ],
);

export const doubtLogs = pgTable("doubt_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  learnerUserId: text("learner_user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  episodeId: uuid("episode_id")
    .notNull()
    .references(() => episodes.id, { onDelete: "cascade" }),
  stepOrder: integer("step_order").notNull(),
  questionText: text("question_text").notNull(),
  answerText: text("answer_text").notNull(),
  uncertain: boolean("uncertain").notNull().default(false),
  audioR2Key: text("audio_r2_key"),
  latencyMs: integer("latency_ms").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const teachPipSessions = pgTable("teach_pip_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  learnerUserId: text("learner_user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  episodeId: uuid("episode_id")
    .notNull()
    .references(() => episodes.id, { onDelete: "cascade" }),
  explanationText: text("explanation_text").notNull(),
  score: integer("score").notNull(),
  passed: boolean("passed").notNull(),
  pipReply: text("pip_reply").notNull(),
  coveredConcepts: jsonb("covered_concepts")
    .$type<string[]>()
    .notNull()
    .default([]),
  missingConcepts: jsonb("missing_concepts")
    .$type<string[]>()
    .notNull()
    .default([]),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const savedNotes = pgTable("saved_notes", {
  id: uuid("id").defaultRandom().primaryKey(),
  learnerUserId: text("learner_user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  episodeId: uuid("episode_id")
    .notNull()
    .references(() => episodes.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  bulletsJson: jsonb("bullets_json").$type<string[]>().notNull().default([]),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const dailyMissions = pgTable("daily_missions", {
  id: uuid("id").defaultRandom().primaryKey(),
  learnerUserId: text("learner_user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  missionDate: text("mission_date").notNull(), // YYYY-MM-DD
  code: text("code").notNull(), // complete_episode | teach_pip | ask_doubt
  title: text("title").notNull(),
  targetCount: integer("target_count").notNull().default(1),
  currentCount: integer("current_count").notNull().default(0),
  xpReward: integer("xp_reward").notNull().default(25),
  completed: boolean("completed").notNull().default(false),
});

export const mistakeReports = pgTable("mistake_reports", {
  id: uuid("id").defaultRandom().primaryKey(),
  reporterUserId: text("reporter_user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  episodeId: uuid("episode_id")
    .notNull()
    .references(() => episodes.id, { onDelete: "cascade" }),
  stepId: uuid("step_id"),
  category: text("category").notNull(), // factual_error | audio_sync | unsafe_content | language_issue | other
  description: text("description").notNull(),
  status: text("status").notNull().default("open"), // open | resolved | dismissed
  resolutionNotes: text("resolution_notes"),
  reviewedBy: text("reviewed_by"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at"),
});

export const aiUsageLogs = pgTable("ai_usage_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  provider: text("provider").notNull().default("sarvam"), // sarvam | openai | fallback
  product: text("product").notNull(), // sarvam-105b | bulbul:v2 | saaras:v2 | mayura:v1 | sarvam-prism | document-ai | dictate
  feature: text("feature").notNull().default("general"), // admin.generate_episode | playback.raise_hand | playback.teach_pip | etc.
  model: text("model").notNull(),
  inputTokens: integer("input_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull().default(0),
  totalTokens: integer("total_tokens").notNull().default(0),
  charactersUsed: integer("characters_used").notNull().default(0),
  creditsUsed: doublePrecision("credits_used").notNull().default(0),
  costInr: doublePrecision("cost_inr").notNull().default(0),
  latencyMs: integer("latency_ms").notNull().default(0),
  status: text("status").notNull().default("success"), // success | fallback | error | quota_exhausted
  userId: text("user_id"),
  episodeId: uuid("episode_id"),
  details: text("details"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const aiWallet = pgTable("ai_wallet", {
  id: text("id").primaryKey().default("sarvam_main"),
  startingCreditsInr: doublePrecision("starting_credits_inr")
    .notNull()
    .default(100),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const stepTranslations = pgTable(
  "step_translations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    stepId: uuid("step_id")
      .notNull()
      .references(() => episodeSteps.id, { onDelete: "cascade" }),
    language: text("language").notNull(),
    narrationText: text("narration_text").notNull(),
    simplerText: text("simpler_text").notNull(),
    romanizedText: text("romanized_text"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("step_translations_step_lang_idx").on(t.stepId, t.language),
  ],
);

export const studyDocuments = pgTable("study_documents", {
  id: uuid("id").defaultRandom().primaryKey(),
  learnerUserId: text("learner_user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  sourceUrl: text("source_url").notNull(),
  pageCount: integer("page_count").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const studyDocumentPages = pgTable(
  "study_document_pages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => studyDocuments.id, { onDelete: "cascade" }),
    pageNumber: integer("page_number").notNull(),
    extractedText: text("extracted_text").notNull().default(""),
    explanationCache: jsonb("explanation_cache")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("study_document_pages_doc_page_idx").on(
      t.documentId,
      t.pageNumber,
    ),
  ],
);

export const studyPresentations = pgTable("study_presentations", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  topic: text("topic").notNull(),
  languageCode: text("language_code").notNull().default("en-IN"),
  slideCount: integer("slide_count").notNull().default(5),
  slidesJson: jsonb("slides_json")
    .$type<
      Array<{
        index: number;
        title: string;
        bullets: string[];
        speakerNotes: string;
        visualHint?: string;
        accentColor: string;
        audioUrl?: string | null;
      }>
    >()
    .notNull()
    .default([]),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
