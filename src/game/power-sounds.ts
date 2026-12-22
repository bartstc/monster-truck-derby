import { cryoRecipe } from "@/audio/cryo-sound";
import { drainRecipe } from "@/audio/drain-sound";
import { empRecipe } from "@/audio/emp-sound";
import { igniteRecipe } from "@/audio/ignite-sound";
import { type PowerRecipe } from "@/audio/power-sound";
import { stampedeRecipe } from "@/audio/stampede-sound";
import { thunderRecipe } from "@/audio/thunder-sound";
import { toxicRecipe } from "@/audio/toxic-sound";
import powerSoundsData from "@/data/power-sounds.json";
import thunderSoundData from "@/data/thunder-sound.json";
import { activeSecondsOf } from "@/sim/powers/update-powers";
import { type PowerId } from "@/sim/types";
import { type TruckTuning } from "@/sim/vehicle/truck";

/** How the sounds of one power play, in the match and in the garage bench. */
export interface PowerSoundSpec {
  /** `seconds` is the time of the loop (`loopSecondsOf`). */
  recipe: (seconds: number) => PowerRecipe;
  duck: { db: number; seconds: number };
  /** False for EMP: its pulse is not a hit. */
  crash: boolean;
  /** False when the loop continues after a punch (Toxic, Ignite). */
  strikeEndsLoop: boolean;
}

/** The time of the loop: the last seconds of the power. The telegraph of Ignite is silent. */
export const loopSecondsOf = (tuning: TruckTuning): number =>
  tuning.ignite?.activeSeconds ?? activeSecondsOf(tuning);

export const POWER_SOUNDS: Record<PowerId, PowerSoundSpec> = {
  thunder: {
    recipe: () => thunderRecipe(structuredClone(thunderSoundData)),
    duck: thunderSoundData.duck,
    crash: true,
    strikeEndsLoop: true,
  },
  emp: {
    ...powerSoundsData.emp,
    recipe: (s) => empRecipe(powerSoundsData.emp, s),
  },
  cryo: {
    ...powerSoundsData.cryo,
    recipe: (s) => cryoRecipe(powerSoundsData.cryo, s),
  },
  drain: {
    ...powerSoundsData.drain,
    recipe: (s) => drainRecipe(powerSoundsData.drain, s),
  },
  toxic: {
    ...powerSoundsData.toxic,
    recipe: (s) => toxicRecipe(powerSoundsData.toxic, s),
  },
  stampede: {
    ...powerSoundsData.stampede,
    recipe: (s) => stampedeRecipe(powerSoundsData.stampede, s),
  },
  ignite: {
    ...powerSoundsData.ignite,
    recipe: (s) => igniteRecipe(powerSoundsData.ignite, s),
  },
};
