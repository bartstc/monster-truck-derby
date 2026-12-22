import combatData from "@/data/combat.json";
import truckData from "@/data/trucks/junkburner.json";
import { type ArenaData, type SpawnPoint } from "@/sim/arena";
import { type CombatTuning } from "@/sim/combat/damage";
import { DT } from "@/sim/constants";
import { Sim } from "@/sim/sim";
import { type InputCommand, type TruckState } from "@/sim/types";

export const seconds = (value: number): number => Math.round(value / DT);

export const createFlatArena = (
  extend: Partial<ArenaData> = {}
): ArenaData => ({
  gravityScale: 1.6,
  halfSize: 400,
  wall: { thickness: 4, visibleHeight: 1, colliderHeight: 40 },
  ramps: [],
  blocks: [],
  spawns: [],
  pads: [],
  ...extend,
});

/** Trucks of the type `default`. Without a value, a truck stands in the center and looks to +Z. */
export const createMatch = (
  points: readonly Partial<SpawnPoint>[],
  arena: Partial<ArenaData> = {},
  combat: CombatTuning = combatData
): Promise<Sim> =>
  Sim.create({
    seed: 1,
    arena: createFlatArena(arena),
    combat,
    trucks: points.map((point) => ({
      type: "junkburner",
      tuning: structuredClone(truckData),
      point: { x: 0, y: 1.4, z: 0, yawRad: 0, ...point },
    })),
  });

/** One truck on a flat floor. */
export const createDrive = (
  point: Partial<SpawnPoint> = {},
  arena: Partial<ArenaData> = {}
): Promise<Sim> => createMatch([point], arena);

export const createCommand = (
  extend: Partial<InputCommand> = {}
): InputCommand => ({
  tick: 0,
  entity: 1,
  throttle: 0,
  steer: 0,
  brake: false,
  handbrake: false,
  boost: false,
  power: false,
  flip: false,
  ...extend,
});

/** Holds the keys for `ticks`, or until `stop` is true. Returns the state of the first truck. */
export const hold = (
  sim: Sim,
  ticks: number,
  keys: Partial<InputCommand> = {},
  stop: (truck: TruckState) => boolean = () => false
): TruckState => {
  const commands = [createCommand(keys)];
  const truck = sim.curr.trucks[0];
  for (let i = 0; i < ticks && !stop(truck); i++) sim.step(commands);
  return truck;
};
