import { type ArenaData } from "../arena";
import { type CombatTuning } from "../combat/damage";
import { DT } from "../constants";
import { heal, poisonOwnerOf } from "../powers/update-powers";
import { nextRandom, type RngState } from "../rng";
import {
  type PadState,
  type PowerupKind,
  type SimEvent,
  type SimState,
} from "../types";

const KINDS: readonly PowerupKind[] = ["boost", "repair", "shield"];

const ticks = (seconds: number): number => Math.round(seconds / DT);

const randomKind = (rng: RngState): PowerupKind =>
  KINDS[Math.min(KINDS.length - 1, Math.floor(nextRandom(rng) * KINDS.length))];

/** Each pad starts with a random powerup. The order of the pads gives the order of the random numbers. */
export const createPads = (arena: ArenaData, rng: RngState): PadState[] =>
  arena.pads.map(() => ({ kind: randomKind(rng), respawnTicks: 0 }));

export const copyPads = (from: readonly PadState[], out: PadState[]): void => {
  for (let i = 0; i < from.length; i++) {
    out[i].kind = from[i].kind;
    out[i].respawnTicks = from[i].respawnTicks;
  }
};

/**
 * Counts down the shields and the empty pads, and gives a powerup to a living truck on a full pad. The truck with the
 * lowest `EntityId` gets it, if two trucks are on the same pad.
 */
export const collectPowerups = (
  state: SimState,
  arena: Readonly<ArenaData>,
  tuning: CombatTuning["powerups"],
  events: SimEvent[]
): void => {
  for (const truck of state.trucks) {
    if (truck.shieldTicks > 0) truck.shieldTicks -= 1;
  }
  const radiusSq = tuning.radius * tuning.radius;
  for (let i = 0; i < state.pads.length; i++) {
    const pad = state.pads[i];
    if (pad.respawnTicks > 0) {
      pad.respawnTicks -= 1;
      if (pad.respawnTicks > 0) continue;
      pad.kind = randomKind(state.rng);
    }
    const { x, z } = arena.pads[i];
    for (const truck of state.trucks) {
      if (truck.hp === 0 || truck.pos.y > tuning.maxHeight) continue;
      const dx = truck.pos.x - x;
      const dz = truck.pos.z - z;
      if (dx * dx + dz * dz > radiusSq) continue;
      if (pad.kind === "boost") truck.boostMeter = 1;
      if (pad.kind === "repair") {
        truck.fireTicks = 0;
        // Poison stops the heal, but the truck takes the repair.
        const blocked = heal(truck, tuning.repairHp);
        if (blocked > 0) {
          state.trucks[poisonOwnerOf(truck) - 1].healBlocked += blocked;
        }
      }
      if (pad.kind === "shield")
        truck.shieldTicks = ticks(tuning.shieldSeconds);
      pad.respawnTicks = ticks(tuning.respawnSeconds);
      events.push({ t: "pickup", e: truck.id, kind: pad.kind });
      break;
    }
  }
};
