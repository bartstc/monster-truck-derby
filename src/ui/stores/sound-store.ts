import { create } from "zustand";
import { persist } from "zustand/middleware";

interface SoundStore {
  muted: boolean;
  /** 0..1, the positions of the sliders. */
  musicVolume: number;
  sfxVolume: number;
  toggleMuted: () => void;
  setMusicVolume: (musicVolume: number) => void;
  setSfxVolume: (sfxVolume: number) => void;
}

/** The sound settings. The browser keeps them after a reload. */
export const useSoundStore = create<SoundStore>()(
  persist(
    (set) => ({
      muted: false,
      musicVolume: 1,
      sfxVolume: 1,
      toggleMuted: () => set((state) => ({ muted: !state.muted })),
      setMusicVolume: (musicVolume) => set({ musicVolume }),
      setSfxVolume: (sfxVolume) => set({ sfxVolume }),
    }),
    { name: "monster-truck-derby-sound" }
  )
);
