import type { RaiseHandResponse, TeachPipResponse } from "@bujila/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { EpisodeDetailResponse } from "../shared/types";
import { mobileFetch } from "../utils/api-client";

export function useEpisodeDetail(id: string | undefined) {
  return useQuery({
    queryKey: ["episode", id],
    queryFn: () =>
      mobileFetch<EpisodeDetailResponse>(`/api/courses/episodes/${id}`),
    enabled: Boolean(id),
  });
}

export function useRaiseHandMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      episodeId: string;
      stepOrder: number;
      pausedAtMs: number;
      questionText: string;
      language: string;
      explainSimpler: boolean;
    }) =>
      mobileFetch<RaiseHandResponse>("/api/playback/raise-hand", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["learner-me"] });
    },
  });
}

export function useTeachPipMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      episodeId: string;
      explanationText: string;
      language: string;
    }) =>
      mobileFetch<TeachPipResponse>("/api/playback/teach-pip", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["learner-me"] });
    },
  });
}

export function useDrawFeedbackMutation() {
  return useMutation({
    mutationFn: (payload: {
      episodeId: string;
      strokeCount: number;
      labelsUsed: string[];
    }) =>
      mobileFetch<{ score: number; feedback: string }>(
        "/api/playback/draw-feedback",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
      ),
  });
}

export function useQuizSubmitMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      episodeId: string;
      answers: Array<{ questionId: string; selectedIndex: number }>;
    }) =>
      mobileFetch<{
        quizScore: number;
        xpEarned: number;
        streakDays: number;
        results: Array<{
          questionId: string;
          correct: boolean;
          explanation: string;
        }>;
      }>("/api/playback/quiz-submit", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["learner-me"] });
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      queryClient.invalidateQueries({ queryKey: ["saved-notes"] });
    },
  });
}

export function useReportMistakeMutation() {
  return useMutation({
    mutationFn: (payload: {
      episodeId: string;
      stepId?: string;
      category: string;
      description: string;
    }) =>
      mobileFetch("/api/playback/report", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  });
}
