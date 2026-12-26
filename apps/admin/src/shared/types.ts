import type { WhiteboardBlock } from "@bujila/shared";

export interface OverviewStats {
  totalEpisodes: number;
  approvedEpisodes: number;
  pendingReviewEpisodes: number;
  openReports: number;
  totalLearners: number;
  completedEpisodes: number;
}

export interface EpisodeSummary {
  id: string;
  chapterId: string;
  title: string;
  slug: string;
  chapterTitle: string;
  courseTitle: string;
  language: string;
  sourceRef: string;
  reviewStatus: "draft" | "in_review" | "approved" | "rejected";
  reviewerNotes: string | null;
}

export interface EpisodeDetail extends EpisodeSummary {
  storyHook: string;
  pipPrompt: string;
  steps: Array<{
    id: string;
    stepOrder: number;
    stage: string;
    title: string;
    narrationText: string;
    simplerText: string;
    whiteboardBlocks: WhiteboardBlock[];
    audioUrl: string | null;
    durationMs: number;
    sourceRef: string;
  }>;
}

export interface CourseOption {
  id: string;
  title: string;
  subject: string;
  classGrade: number;
  board: string;
}

export interface ChapterOption {
  id: string;
  courseId?: string;
  title: string;
  courseTitle: string;
}

export interface UsageSummary {
  totalRequests: number;
  sarvamRequests: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalTokens: number;
  totalCharacters: number;
  totalCreditsUsed: number;
  totalCostInr: number;
}

export interface UsageWallet {
  startingCreditsInr: number;
  totalSpentInr: number;
  remainingCreditsInr: number;
  updatedAt: string | null;
}

export interface UsageBreakdownRow {
  product?: string;
  feature?: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  charactersUsed: number;
  creditsUsed: number;
  costInr: number;
}

export interface AiUsageLogRow {
  id: string;
  provider: string;
  product: string;
  feature: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  charactersUsed: number;
  creditsUsed: number;
  costInr: number;
  latencyMs: number;
  status: string;
  details: string | null;
  createdAt: string;
}

export interface AdminUsageResponse {
  wallet: UsageWallet;
  summary: UsageSummary;
  byProduct: UsageBreakdownRow[];
  byFeature: UsageBreakdownRow[];
  recentLogs: AiUsageLogRow[];
}

export interface MistakeReport {
  id: string;
  episodeId: string;
  category: string;
  description: string;
  status: "open" | "resolved" | "dismissed";
  createdAt: string;
}
