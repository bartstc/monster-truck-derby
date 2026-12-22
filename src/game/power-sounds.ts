import { cryoRecipe } from "@/audio/cryo-sound";
import { drainRecipe } from "@/audio/drain-sound";
import { empRecipe } from "@/audio/emp-sound";
import { type PowerRecipe } from "@/audio/power-sound";
import { stampedeRecipe } from "@/audio/stampede-sound";
import { thunderRecipe } from "@/audio/thunder-sound";
import { toxicRecipe } from "@/audio/toxic-sound";
import powerSoundsData from "@/data/power-sounds.json";
import thunderSoundData from "@/data/thunder-sound.json";
import { type PowerId } from "@/sim/types";

/** How the sounds of one power play, in the match and in the garage bench. */
export interface PowerSoundSpec {
  /** `seconds` is the time that the power is loaded or active. */
  recipe: (seconds: number) => PowerRecipe;
  duck: { db: number; seconds: number };
  /** False for EMP: its pulse is not a hit. */
  crash: boolean;
  /** False when the loop continues after a punch (Toxic). */
  strikeEndsLoop: boolean;
}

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
};
