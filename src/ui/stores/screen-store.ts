import { create } from "zustand";

export type Screen = "menu" | "match" | "results";

interface ScreenStore {
  screen: Screen;
  goTo: (screen: Screen) => void;
}

export const useScreenStore = create<ScreenStore>((set) => ({
  screen: "menu",
  goTo: (screen) => set({ screen }),
}));
