import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import type {
  CoursesResponse,
  LearnerMeResponse,
  NotesResponse,
} from "../shared/types";
import { useBujilaStore } from "../stores/use-bujila-store";
import {
  mobileFetch,
  setSessionCookie,
  signOutSession,
} from "../utils/api-client";

export function useLearnerMe() {
  const hydratedRef = useRef(false);
  const setPreferredLanguage = useBujilaStore((s) => s.setPreferredLanguage);
  const query = useQuery({
    queryKey: ["learner-me"],
    queryFn: () => mobileFetch<LearnerMeResponse>("/api/learner/me"),
    retry: false,
  });

  useEffect(() => {
    const lang = query.data?.profile?.preferredLanguage;
    if (lang && !hydratedRef.current) {
      hydratedRef.current = true;
      setPreferredLanguage(lang);
    }
  }, [query.data?.profile?.preferredLanguage, setPreferredLanguage]);

  return query;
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
    mutationFn: (patch: Record<string, boolean | string | number>) =>
      mobileFetch("/api/learner/preferences", {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["learner-me"] });
    },
  });
}

export function useClaimDailyBonus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      mobileFetch<{ ok: boolean; xpAdded: number; totalXp: number }>(
        "/api/learner/claim-daily-bonus",
        { method: "POST" },
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["learner-me"] });
    },
  });
}

export function useSignOut(onDone: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: signOutSession,
    onSuccess: () => {
      queryClient.clear();
      onDone();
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
