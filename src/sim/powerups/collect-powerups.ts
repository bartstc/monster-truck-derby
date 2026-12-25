import { type ArenaData, type PadData } from "../arena";
import { type CombatTuning } from "../combat/damage";
import { DT } from "../constants";
import {
  type PadState,
  type PowerupKind,
  type SimEvent,
  type SimState,
  type Vec3,
} from "../types";

const KINDS: readonly PowerupKind[] = ["boost", "repair", "shield"];

const ticks = (seconds: number): number => Math.round(seconds / DT);

const kindOf = (name: string): PowerupKind => {
  const kind = KINDS.find((k) => k === name);
  if (!kind) throw new Error(`Unknown powerup: ${name}`);
  return kind;
};

export const createPads = (arena: ArenaData): PadState[] =>
  arena.pads.map(({ kind }) => ({ kind: kindOf(kind), respawnTicks: 0 }));

/** A truck on the floor cannot reach a powerup in the air, because `airReach` limits the height difference. */
const touches = (
  { x, y, z }: Readonly<Vec3>,
  pad: Readonly<PadData>,
  { radius, maxHeight, airReach }: CombatTuning["powerups"]
): boolean => {
  const inReach =
    pad.y === undefined ? y <= maxHeight : Math.abs(y - pad.y) <= airReach;
  if (!inReach) return false;
  const dx = x - pad.x;
  const dz = z - pad.z;
  return dx * dx + dz * dz <= radius * radius;
};

export const copyPads = (from: readonly PadState[], out: PadState[]): void => {
  for (let i = 0; i < from.length; i++) {
    out[i].kind = from[i].kind;
    out[i].respawnTicks = from[i].respawnTicks;
  }
};

/**
 * Counts down the shields, the speed effects and the empty pads, and gives a powerup to a living truck on a full pad. The
 * truck with the lowest `EntityId` gets it, if two trucks are on the same pad. A truck with full HP leaves a repair.
 */
export const collectPowerups = (
  state: SimState,
  arena: Readonly<ArenaData>,
  tuning: CombatTuning["powerups"],
  events: SimEvent[]
): void => {
  for (const truck of state.trucks) {
    if (truck.shieldTicks > 0) truck.shieldTicks -= 1;
    if (truck.speedTicks > 0) truck.speedTicks -= 1;
    if (truck.speedTicks === 0) truck.speedShare = 0;
  }
  for (let i = 0; i < state.pads.length; i++) {
    const pad = state.pads[i];
    if (pad.respawnTicks > 0) {
      pad.respawnTicks -= 1;
      if (pad.respawnTicks > 0) continue;
    }
    for (const truck of state.trucks) {
      if (truck.hp === 0 || !touches(truck.pos, arena.pads[i], tuning))
        continue;
      if (pad.kind === "repair" && truck.hp === truck.maxHp) continue;
      if (pad.kind === "boost") {
        truck.speedTicks = ticks(tuning.speedSeconds);
        truck.speedShare = tuning.speedShare;
      }
      if (pad.kind === "repair") {
        truck.fireTicks = 0;
        truck.pitTicks = 0;
        truck.hp = Math.min(truck.maxHp, truck.hp + tuning.repairHp);
      }
      if (pad.kind === "shield")
        truck.shieldTicks = ticks(tuning.shieldSeconds);
      pad.respawnTicks = ticks(tuning.respawnSeconds);
      events.push({ t: "pickup", e: truck.id, kind: pad.kind });
      break;
    }
  }
};
