import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  CoursesResponse,
  LearnerMeResponse,
  NotesResponse,
} from "../shared/types";
import { mobileFetch, setSessionCookie } from "../utils/api-client";

export function useLearnerMe() {
  return useQuery({
    queryKey: ["learner-me"],
    queryFn: () => mobileFetch<LearnerMeResponse>("/api/learner/me"),
    retry: false,
  });
}

export function useCourses() {
  return useQuery({
    queryKey: ["courses"],
    queryFn: () => mobileFetch<CoursesResponse>("/api/courses"),
  });
}

export function useSavedNotes() {
  return useQuery({
    queryKey: ["saved-notes"],
    queryFn: () => mobileFetch<NotesResponse>("/api/learner/notes"),
  });
}

export function useUpdatePreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: Record<string, boolean | string>) =>
      mobileFetch("/api/learner/preferences", {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["learner-me"] });
    },
  });
}

export function useDeleteAccount(onDone: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => mobileFetch("/api/learner/account", { method: "DELETE" }),
    onSuccess: () => {
      setSessionCookie(null);
      queryClient.clear();
      onDone();
    },
  });
}
