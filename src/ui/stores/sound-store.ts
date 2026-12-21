import { create } from "zustand";

interface SoundStore {
  muted: boolean;
  toggleMuted: () => void;
}

export const useSoundStore = create<SoundStore>((set) => ({
  muted: false,
  toggleMuted: () => set((state) => ({ muted: !state.muted })),
}));
