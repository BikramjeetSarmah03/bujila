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

export interface ChapterOption {
  id: string;
  title: string;
  courseTitle: string;
}

export interface MistakeReport {
  id: string;
  episodeId: string;
  category: string;
  description: string;
  status: "open" | "resolved" | "dismissed";
  createdAt: string;
}
