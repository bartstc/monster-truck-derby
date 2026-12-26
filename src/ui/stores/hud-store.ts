import { create } from "zustand";

/** The game writes this at 10 Hz or less. Primitives only. */
interface HudStore {
  hp: number;
  maxHp: number;
  /** "3", "2", "1", "GO!" or an empty text. */
  banner: string;
  /** 0..1 */
  boost: number;
  /** m/s, without a sign. */
  speed: number;
  /** Whole seconds until the shield of the player ends. 0 without a shield. */
  shield: number;
  /** Whole seconds until the speed powerup of the player ends. 0 without it. */
  speedBonus: number;
  /** "POWER READY", "POWER ON!", "STUN", "FROZEN", or an empty text in the cooldown. */
  power: string;
  /** 0..1, full when the power is ready or on. -1 for a type without a power. */
  powerMeter: number;
  /** The truck lies on its side or its roof. */
  flipped: boolean;
  /** The name of the truck that an eliminated player watches, or an empty text. */
  watching: string;
  /** The state of the connection of an online match, or an empty text. */
  notice: string;
}

export const useHudStore = create<HudStore>(() => ({
  hp: 1,
  maxHp: 1,
  banner: "",
  boost: 1,
  speed: 0,
  shield: 0,
  speedBonus: 0,
  power: "",
  powerMeter: -1,
  flipped: false,
  watching: "",
  notice: "",
}));
