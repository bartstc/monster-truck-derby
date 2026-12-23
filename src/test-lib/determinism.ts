import aiData from "@/data/ai.json";
import junkyard from "@/data/arenas/junkyard.json";
import combatData from "@/data/combat.json";
import truckData from "@/data/trucks/junkburner.json";
import { TRUCK_TYPES } from "@/game/truck-types";
import { Bots } from "@/sim/ai/bots";
import { winnerOf } from "@/sim/match/winner-of";
import {
  readReplayCommands,
  type Replay,
  ReplayRecorder,
} from "@/sim/replay/replay";
import { serializeGameState } from "@/sim/serialize/game-state";
import { Sim, type SimOptions } from "@/sim/sim";
import { type InputCommand, type SimState } from "@/sim/types";

import { createCommand } from "./run-sim";

// AIDEV-NOTE: Import nothing from Node here. Phase 6 runs this match in browsers (D014).

interface ScriptPart {
  /** The keys stay until the next part starts. */
  fromTick: number;
  keys: Partial<InputCommand>;
}

/** A change of this script changes the golden hash. */
const SCRIPT: readonly ScriptPart[] = [
  { fromTick: 0, keys: { throttle: 1 } },
  { fromTick: 40, keys: { throttle: 1, boost: true } },
  { fromTick: 150, keys: { steer: 1 } },
  { fromTick: 200, keys: { throttle: 1, steer: -1, handbrake: true } },
  { fromTick: 260, keys: { throttle: -1 } },
  { fromTick: 340, keys: { throttle: -1, steer: 1 } },
  { fromTick: 380, keys: { throttle: 1, steer: -1, boost: true } },
  { fromTick: 460, keys: { throttle: 1, steer: 1 } },
  { fromTick: 520, keys: { flip: true } },
  { fromTick: 521, keys: {} },
  { fromTick: 550, keys: { throttle: 1, steer: 0.5 } },
];

/** 28 m before the middle ramp. From here, the script uses each mechanic. */
const START = { ...junkyard.spawns[0], z: junkyard.ramps[0].z + 28 };

export interface ScriptedMatchOptions {
  seed: number;
  ticks: number;
  onTick?: (state: Readonly<SimState>) => void;
}

/** Runs the script with the real data of the game. Returns the snapshot of the physics world. */
export const runScriptedMatch = async ({
  seed,
  ticks,
  onTick,
}: ScriptedMatchOptions): Promise<Uint8Array> => {
  const sim = await Sim.create({
    seed,
    arena: structuredClone(junkyard),
    combat: combatData,
    trucks: [
      {
        type: "junkburner",
        tuning: structuredClone(truckData),
        point: START,
      },
    ],
  });
  for (let tick = 0; tick < ticks; tick++) {
    const part = SCRIPT.findLast(({ fromTick }) => fromTick <= tick);
    sim.step([createCommand({ tick, ...part?.keys })]);
    onTick?.(sim.curr);
  }
  const snapshot = sim.takeSnapshot();
  sim.dispose();
  return snapshot;
};

/** The world and the match state in one array, for a hash. */
export const hashMaterial = (sim: Sim): Uint8Array => {
  const world = sim.takeSnapshot();
  const game = serializeGameState(sim.curr);
  const out = new Uint8Array(world.length + game.length);
  out.set(world);
  out.set(game, world.length);
  return out;
};

const TYPE_NAMES = Object.keys(TRUCK_TYPES);

/** All spawn points of the junkyard. The types turn with the seed, because an arena has fewer spawn points than types. */
export const botMatchOptions = (seed: number): SimOptions => ({
  seed,
  arena: structuredClone(junkyard),
  combat: combatData,
  trucks: junkyard.spawns.map((point, i) => {
    const type = TYPE_NAMES[(i + seed) % TYPE_NAMES.length];
    return { type, tuning: structuredClone(TRUCK_TYPES[type]), point };
  }),
});

export interface BotMatchResult {
  /** The world and the match state at the end. */
  material: Uint8Array;
  winner: number;
  replay: Replay;
}

/** Runs a match of bots, until a winner or `ticks`. It records the commands. */
export const runBotMatch = async (
  seed: number,
  ticks: number
): Promise<BotMatchResult> => {
  const sim = await Sim.create(botMatchOptions(seed));
  const count = sim.curr.trucks.length;
  const bots = new Bots(aiData, junkyard, {
    seed,
    ids: sim.curr.trucks.map((t) => t.id),
    humanId: 0,
    difficulty: "normal",
    truckCount: count,
  });
  const recorder = new ReplayRecorder(seed, count);
  for (let i = 0; i < ticks && winnerOf(sim.curr) === 0; i++) {
    bots.think(sim.curr, sim.events);
    recorder.record(bots.commands);
    sim.step(bots.commands);
  }
  const result = {
    material: hashMaterial(sim),
    winner: winnerOf(sim.curr),
    replay: recorder.finish(),
  };
  sim.dispose();
  return result;
};

/** Plays the recorded commands in a new sim. No bot runs. */
export const playReplay = async (
  replay: Replay
): Promise<Pick<BotMatchResult, "material" | "winner">> => {
  const sim = await Sim.create(botMatchOptions(replay.seed));
  const commands = sim.curr.trucks.map(() => createCommand());
  for (let tick = 0; tick < replay.ticks; tick++) {
    readReplayCommands(replay, tick, commands);
    sim.step(commands);
  }
  const result = { material: hashMaterial(sim), winner: winnerOf(sim.curr) };
  sim.dispose();
  return result;
};
