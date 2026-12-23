import { type EngineSoundTuning } from "@/audio/engine-sound";
import { type PadTuning, type TruckSoundsTuning } from "@/audio/truck-sounds";
import engineSoundData from "@/data/engine-sound.json";
import truckSoundsData from "@/data/truck-sounds.json";
import truckVoicesData from "@/data/truck-voices.json";

/** The engine and the nitro of one truck type, as the dev chose them in the garage (D100). */
interface TruckVoice {
  engine: EngineSoundTuning["voice"] & { name: string; trim: number };
  nitro: {
    name: string;
    trim: number;
    pitchSemitones: number;
    driveDb: number;
    /** The level of each layer. The names are the keys of `nitroLayers`. */
    levelsDb: Record<string, number>;
  };
}

const VOICES: Readonly<Record<string, TruckVoice>> = truckVoicesData.trucks;
const NITRO_LAYERS: Readonly<
  Record<string, { when: string; attackSeconds?: number }>
> = truckVoicesData.nitroLayers;

const voiceOf = (type: string): TruckVoice => VOICES[type] ?? VOICES.junkburner;

/** The engine of a truck type. The debug panel can change `mix`, so it is a new object. */
export const engineTuningOf = (type: string): EngineSoundTuning => {
  const { trim, ...voice } = voiceOf(type).engine;
  const { volume, throttleShare, ...gears } = engineSoundData;
  const { idleRpm, redlineRpm } = voice;
  return {
    mix: {
      ...gears,
      volume: volume * trim,
      idleRpm,
      redlineRpm,
      throttleRpm: Math.round(throttleShare * (redlineRpm - idleRpm)),
    },
    voice,
  };
};

const nitroPadOf = (type: string): PadTuning => {
  const { name, trim, pitchSemitones, driveDb, levelsDb } = voiceOf(type).nitro;
  return {
    pad: name,
    hold: true,
    trim,
    pitchSemitones,
    driveDb,
    layers: Object.entries(levelsDb).map(([layer, levelDb]) => ({
      ...NITRO_LAYERS[layer],
      name: layer,
      levelDb,
      urls: [`/assets/audio/truck-lab/nitro-${layer}-0.ogg`],
    })),
  };
};

/** The sounds of the player truck: the nitro of its type, and the other sounds that all types have. */
export const truckSoundsTuningOf = (type: string): TruckSoundsTuning => {
  const data = structuredClone(truckSoundsData);
  return { ...data, sounds: { ...data.sounds, nitro: nitroPadOf(type) } };
};
