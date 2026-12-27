import type { EpisodeStepDto } from "@bujila/shared";

export interface LearnerMeResponse {
  user: { id: string; email: string; name: string };
  profile: {
    id: string;
    displayName: string;
    classGrade: number;
    board: string;
    preferredLanguage: string;
    dailyGoalMinutes: number;
    xp: number;
    streakDays: number;
    reducedMotion: boolean;
    textOnlyMode: boolean;
    dataSaver: boolean;
  } | null;
  parentalConsent: { id: string; status: string } | null;
  missions: Array<{
    id: string;
    title: string;
    currentCount: number;
    targetCount: number;
    xpReward: number;
    completed: boolean;
  }>;
  dailyBonus?: {
    claimed: boolean;
    eligible: boolean;
    xpReward: number;
  };
  badges?: Array<{
    code: string;
    name: string;
    earned: boolean;
    progressLabel: string;
  }>;
}

export interface CoursesResponse {
  courses: Array<{
    id: string;
    title: string;
    subject?: string;
    board?: string;
    description: string;
    chapters: Array<{
      id: string;
      title: string;
      episodes: Array<{
        id: string;
        title: string;
        summary: string;
        estimatedMinutes: number;
        unlocked: boolean;
        progress: { status: string; xpEarned: number } | null;
      }>;
    }>;
  }>;
}

export interface NotesResponse {
  notes: Array<{
    id: string;
    title: string;
    bulletsJson: string[];
    createdAt: string;
  }>;
}

export interface EpisodeDetailResponse {
  episode: {
    id: string;
    title: string;
    storyHook: string;
    pipPrompt: string;
    drawPrompt: string;
    drawExpectedLabels: string[];
    recapBullets: string[];
    language: string;
    sourceRef: string;
    steps: EpisodeStepDto[];
    quizQuestions: Array<{
      id: string;
      prompt: string;
      options: string[];
      hint: string;
    }>;
    progress: { lastStepOrder: number; pausedAtMs: number } | null;
  };
}
