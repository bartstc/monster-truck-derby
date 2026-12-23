import { damageTruck } from "../combat/resolve-hits";
import { DT } from "../constants";
import { detCos, detSin } from "../math/det";
import { forwardOf } from "../math/vec";
import { type SimEvent, type Vec3 } from "../types";
import { type Truck } from "../vehicle/truck";

import { driveWarning, isActive } from "./warned-power";

const ticks = (seconds: number): number => Math.round(seconds / DT);

const forward: Vec3 = { x: 0, y: 0, z: 0 };
const impulse: Vec3 = { x: 0, y: 0, z: 0 };

/**
 * Wrecking Ball: a ball goes around the truck in a horizontal circle. It starts at the rear and goes to the left side
 * first. A near truck takes damage and a push along the path of the ball, one time in each turn.
 * AIDEV-NOTE: The ball is only a distance check. It has no collider, so walls and cars do not stop it. Its damage is not a
 * hit: it starts no power, and the spikes of Nomad do not return it. The angle comes from `powerTicks`, and the view uses
 * the same rule.
 */
export const driveWreckingBall = (
  truck: Truck,
  trucks: readonly Truck[],
  /** `powerups.shieldDamageShare`. */
  shieldShare: number,
  events: SimEvent[]
): void => {
  const { state, tuning } = truck;
  const ball = tuning.wreckingBall;
  if (!ball) return;
  driveWarning(truck, "wreckingBall", ball, events);
  if (!isActive(state, ball)) return;
  if (state.stunTicks > 0 || state.frozenTicks > 0) {
    state.powerTicks = 0;
    state.powerCooldownTicks = ticks(ball.cooldownSeconds);
    return;
  }
  const active = ticks(ball.activeSeconds);
  const elapsed = active - state.powerTicks;
  if (elapsed === 0) state.ballTurns.fill(0);
  // The number of the current turn, from 1.
  const turn = Math.floor((elapsed * ball.turns) / active) + 1;
  const angle = (2 * Math.PI * ball.turns * (elapsed + 1)) / active;

  forwardOf(state.rot, forward);
  const length = Math.sqrt(forward.x * forward.x + forward.z * forward.z);
  // A truck that stands on its nose has no horizontal direction.
  const fx = length > 0 ? forward.x / length : 0;
  const fz = length > 0 ? forward.z / length : 1;
  const sin = detSin(angle);
  const cos = detCos(angle);
  // The left side of the truck is (fz, -fx).
  const x = state.pos.x + (fz * sin - fx * cos) * ball.radius;
  const z = state.pos.z + (-fx * sin - fz * cos) * ball.radius;

  for (let i = 0; i < trucks.length; i++) {
    const other = trucks[i];
    if (other === truck || other.state.hp === 0) continue;
    if (state.ballTurns[i] === turn) continue;
    const { pos } = other.state;
    const dx = pos.x - x;
    const dy = pos.y - state.pos.y;
    const dz = pos.z - z;
    if (dx * dx + dy * dy + dz * dz > ball.hitRadius * ball.hitRadius) continue;
    state.ballTurns[i] = turn;

    const before = other.state.hp;
    damageTruck(
      other,
      other.state.maxHp * ball.damageShare,
      shieldShare,
      events,
      truck
    );
    const scale = ball.pushSpeed * other.body.mass();
    impulse.x = (fz * cos + fx * sin) * scale;
    impulse.z = (-fx * cos + fz * sin) * scale;
    other.body.applyImpulse(impulse, true);
    events.push({
      t: "powerHit",
      a: state.id,
      b: other.state.id,
      power: "wreckingBall",
      dmg: before - other.state.hp,
      pos: { x, y: state.pos.y, z },
    });
  }
};
