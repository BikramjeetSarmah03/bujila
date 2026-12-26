import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminUsageResponse,
  ChapterOption,
  CourseOption,
  EpisodeDetail,
  EpisodeSummary,
  MistakeReport,
  OverviewStats,
} from "../shared/types";
import {
  apiFetch,
  getSession,
  signInAdmin,
  signOutAdmin,
} from "../utils/api-client";

export function useAdminSession() {
  return useQuery({
    queryKey: ["admin-session"],
    queryFn: getSession,
  });
}

export function useSignInAdmin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      signInAdmin(email, password),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-session"] });
    },
  });
}

export function useSignOutAdmin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: signOutAdmin,
    onSuccess: () => {
      queryClient.clear();
      queryClient.invalidateQueries({ queryKey: ["admin-session"] });
    },
  });
}

export function useAdminOverview(enabled: boolean) {
  return useQuery({
    queryKey: ["admin-overview"],
    queryFn: () => apiFetch<{ stats: OverviewStats }>("/api/admin/overview"),
    enabled,
  });
}

export function useAdminEpisodes() {
  return useQuery({
    queryKey: ["admin-episodes"],
    queryFn: () =>
      apiFetch<{
        courses: CourseOption[];
        episodes: EpisodeSummary[];
        chapters: ChapterOption[];
      }>("/api/admin/episodes"),
  });
}

export function useCreateCourse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      title: string;
      subject: string;
      classGrade: number;
      board: string;
      description: string;
      accentColor: string;
    }) =>
      apiFetch("/api/admin/courses", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-episodes"] });
    },
  });
}

export function useCreateChapter() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      courseId: string;
      title: string;
      description: string;
    }) =>
      apiFetch("/api/admin/chapters", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-episodes"] });
    },
  });
}

export function useAdminUsage() {
  return useQuery({
    queryKey: ["admin-usage"],
    queryFn: () => apiFetch<AdminUsageResponse>("/api/admin/usage"),
    refetchInterval: 10_000,
  });
}

export function useUpdateWalletBalance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (startingCreditsInr: number) =>
      apiFetch("/api/admin/usage/wallet", {
        method: "PATCH",
        body: JSON.stringify({ startingCreditsInr }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-usage"] });
    },
  });
}

export function useAdminEpisodeDetail(id: string | null) {
  return useQuery({
    queryKey: ["admin-episode-detail", id],
    queryFn: () =>
      apiFetch<{ episode: EpisodeDetail }>(`/api/admin/episodes/${id}`),
    enabled: Boolean(id),
  });
}

export function useReviewEpisode(selectedId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      status,
      reviewerNotes,
    }: {
      status: "approved" | "rejected";
      reviewerNotes: string;
    }) =>
      apiFetch(`/api/admin/episodes/${selectedId}/review`, {
        method: "PATCH",
        body: JSON.stringify({ reviewStatus: status, reviewerNotes }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-episodes"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      queryClient.invalidateQueries({
        queryKey: ["admin-episode-detail", selectedId],
      });
    },
  });
}

export function useGenerateEpisode() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      chapterId: string;
      title: string;
      topic: string;
      classGrade: number;
      language: string;
      sourceRef: string;
    }) =>
      apiFetch<{ episode: EpisodeSummary }>("/api/admin/episodes/generate", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-episodes"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });
}

export function useAdminReports() {
  return useQuery({
    queryKey: ["admin-reports"],
    queryFn: () => apiFetch<{ reports: MistakeReport[] }>("/api/admin/reports"),
  });
}

export function useResolveReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      status,
    }: { id: string; status: "resolved" | "dismissed" }) =>
      apiFetch(`/api/admin/reports/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-reports"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });
}
