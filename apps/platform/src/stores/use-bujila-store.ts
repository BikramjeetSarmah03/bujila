import { create } from "zustand";

export type PlaybackSpeed = 0.75 | 1 | 1.25 | 1.5;

interface BujilaStoreState {
  muted: boolean;
  speechEnabled: boolean;
  speed: PlaybackSpeed;
  simplerMode: boolean;
  floatingXp: string | null;
  toggleMuted: () => void;
  toggleSpeechEnabled: () => void;
  cycleSpeed: () => void;
  toggleSimplerMode: () => void;
  triggerFloatingXp: (label: string) => void;
}

const SPEEDS: PlaybackSpeed[] = [0.75, 1, 1.25, 1.5];

export const useBujilaStore = create<BujilaStoreState>((set) => ({
  muted: false,
  speechEnabled: true,
  speed: 1,
  simplerMode: false,
  floatingXp: null,
  toggleMuted: () => set((s) => ({ muted: !s.muted })),
  toggleSpeechEnabled: () => set((s) => ({ speechEnabled: !s.speechEnabled })),
  cycleSpeed: () =>
    set((s) => {
      const next = SPEEDS[(SPEEDS.indexOf(s.speed) + 1) % SPEEDS.length] ?? 1;
      return { speed: next };
    }),
  toggleSimplerMode: () => set((s) => ({ simplerMode: !s.simplerMode })),
  triggerFloatingXp: (label) => {
    set({ floatingXp: label });
    setTimeout(() => set({ floatingXp: null }), 1000);
  },
}));
