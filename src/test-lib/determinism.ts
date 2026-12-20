import junkyard from "@/data/arenas/junkyard.json";
import combatData from "@/data/combat.json";
import truckData from "@/data/trucks/default.json";
import { Sim } from "@/sim/sim";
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
        type: "default",
        tuning: structuredClone(truckData),
        point: junkyard.spawns[0],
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
