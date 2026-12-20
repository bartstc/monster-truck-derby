import { create } from "zustand";

interface SoundStore {
  muted: boolean;
  toggleMuted: () => void;
}

export const useSoundStore = create<SoundStore>((set) => ({
  // AIDEV-TODO: The sound is off by default for now, by request of the dev. Turn it on again later.
  muted: true,
  toggleMuted: () => set((state) => ({ muted: !state.muted })),
}));
