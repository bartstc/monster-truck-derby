import { create } from "zustand";

/** The game writes this at 10 Hz or less. Primitives only. */
interface HudStore {
  hp: number;
  maxHp: number;
  /** "3", "2", "1", "GO!" or an empty text. */
  banner: string;
  /** The trucks that the player eliminated. */
  kos: number;
  /** 0..1 */
  boost: number;
  /** m/s, without a sign. */
  speed: number;
  /** Whole seconds until the shield of the player ends. 0 without a shield. */
  shield: number;
}

export const useHudStore = create<HudStore>(() => ({
  hp: 1,
  maxHp: 1,
  banner: "",
  kos: 0,
  boost: 1,
  speed: 0,
  shield: 0,
}));
