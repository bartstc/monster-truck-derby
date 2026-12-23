import { bladesRecipe } from "@/audio/blades-sound";
import { cryoRecipe } from "@/audio/cryo-sound";
import { fullSendRecipe } from "@/audio/full-send-sound";
import { igniteRecipe } from "@/audio/ignite-sound";
import { plowRecipe } from "@/audio/plow-sound";
import { type PowerRecipe } from "@/audio/power-sound";
import { spikesRecipe } from "@/audio/spikes-sound";
import { stampedeRecipe } from "@/audio/stampede-sound";
import { stingRecipe } from "@/audio/sting-sound";
import { thunderRecipe } from "@/audio/thunder-sound";
import { wreckingBallRecipe } from "@/audio/wrecking-ball-sound";
import powerSoundsData from "@/data/power-sounds.json";
import thunderSoundData from "@/data/thunder-sound.json";
import { DT } from "@/sim/constants";
import { activeSecondsOf } from "@/sim/powers/update-powers";
import { type PowerId } from "@/sim/types";
import { type TruckTuning } from "@/sim/vehicle/truck";

/** How the sounds of one power play, in the match and in the garage bench. */
export interface PowerSoundSpec {
  /** `seconds` is the time of the loop (`loopSecondsOf`). */
  recipe: (seconds: number) => PowerRecipe;
  duck: { db: number; seconds: number };
  /** False for a strike that is not a hit: Full Send, Sting, Hidden Spikes, Plow and Blades. Wrecking Ball: its hit has no normal crash. */
  crash: boolean;
  /** False when the power continues after its strike (Ignite, Hidden Spikes, Plow, Wrecking Ball, Blades). */
  strikeEndsLoop: boolean;
}

/** The time of the loop. The telegraph of Ignite and Plow is silent, and the loop of Full Send is only its charge. */
export const loopSecondsOf = (tuning: TruckTuning): number =>
  tuning.ignite?.activeSeconds ??
  tuning.fullSend?.chargeSeconds ??
  (tuning.spikes ?? tuning.plow ?? tuning.wreckingBall ?? tuning.blades)
    ?.activeSeconds ??
  activeSecondsOf(tuning);

/** True while the loop plays: the last seconds of the power, but the first seconds of Full Send. */
export const isLooping = (tuning: TruckTuning, powerTicks: number): boolean =>
  tuning.fullSend
    ? powerTicks * DT > tuning.fullSend.launchSeconds + DT / 2
    : powerTicks > 0 && powerTicks <= Math.round(loopSecondsOf(tuning) / DT);

export const POWER_SOUNDS: Record<PowerId, PowerSoundSpec> = {
  thunder: {
    recipe: () => thunderRecipe(structuredClone(thunderSoundData)),
    duck: thunderSoundData.duck,
    crash: true,
    strikeEndsLoop: true,
  },
  fullSend: {
    ...powerSoundsData.fullSend,
    recipe: () => fullSendRecipe(powerSoundsData.fullSend),
  },
  cryo: {
    ...powerSoundsData.cryo,
    recipe: (s) => cryoRecipe(powerSoundsData.cryo, s),
  },
  stampede: {
    ...powerSoundsData.stampede,
    recipe: (s) => stampedeRecipe(powerSoundsData.stampede, s),
  },
  ignite: {
    ...powerSoundsData.ignite,
    recipe: (s) => igniteRecipe(powerSoundsData.ignite, s),
  },
  spikes: {
    ...powerSoundsData.spikes,
    recipe: () => spikesRecipe(powerSoundsData.spikes),
  },
  plow: {
    ...powerSoundsData.plow,
    recipe: (s) => plowRecipe(powerSoundsData.plow, s),
  },
  wreckingBall: {
    ...powerSoundsData.wreckingBall,
    recipe: (s) => wreckingBallRecipe(powerSoundsData.wreckingBall, s),
  },
  blades: {
    ...powerSoundsData.blades,
    recipe: (s) => bladesRecipe(powerSoundsData.blades, s),
  },
  sting: {
    ...powerSoundsData.sting,
    recipe: () => stingRecipe(powerSoundsData.sting),
  },
};
