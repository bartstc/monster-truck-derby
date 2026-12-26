import { type RigidBody } from "@dimforge/rapier3d-deterministic-compat";

import obstacles from "@/data/obstacles.json";
import { roundFloorHeight } from "@/lib/round-arena";

import { type ArenaData, type MoverData } from "../arena";
import { DT } from "../constants";
import { detCos, detSin } from "../math/det";
import { type SimEvent, type SimState, type Vec3 } from "../types";
import { type Truck } from "../vehicle/truck";

import { type Barrel } from "./barrels";
import { type Movable } from "./movables";
import { hurt } from "./traps";

/** The shape is a line of `halfLength` with a round edge of `radius`. A line of 0 is a circle. */
export interface MoverTuning {
  halfLength: number;
  radius: number;
  /** An object above this height does not touch it. In meters, from the floor. */
  height: number;
  /** The time of one turn, or of one way there and back. 0 for a mover that stands still. */
  periodSeconds: number;
  spins: boolean;
  /** The speed that a truck has after the contact, away from the mover. */
  pushSpeed: number;
  upSpeed: number;
  damageShare: number;
}

export interface MoverPose {
  x: number;
  z: number;
  yawRad: number;
}

const TUNINGS: Record<string, MoverTuning> = obstacles.movers;
/** The distance from the center of a truck to its side, in meters. */
const TRUCK_RADIUS = 1.5;
const TURN = Math.PI * 2;

const pose: MoverPose = { x: 0, z: 0, yawRad: 0 };
const poseBefore: MoverPose = { x: 0, z: 0, yawRad: 0 };
const impulse: Vec3 = { x: 0, y: 0, z: 0 };
/** The direction from the mover to the object. */
const away = { x: 0, z: 0 };

export const moverTuning = (look: string): MoverTuning => {
  const tuning = TUNINGS[look];
  if (!tuning) throw new Error(`Unknown mover: ${look}`);
  return tuning;
};

// AIDEV-NOTE: The pose is a function of the match time, the same as the crusher. Thus, a mover needs no entry in `SimState`.
/** The place of a mover at a time of the match. It writes to `out`. */
export const moverPose = (
  { look, x, z, yawRad, travel = 0, phase = 0 }: Readonly<MoverData>,
  seconds: number,
  out: MoverPose
): void => {
  const { periodSeconds, spins } = moverTuning(look);
  const turns = periodSeconds > 0 ? seconds / periodSeconds + phase : 0;
  const angle = (turns - Math.floor(turns)) * TURN;
  const offset = travel * detSin(angle);
  out.x = x + detSin(yawRad) * offset;
  out.z = z + detCos(yawRad) * offset;
  out.yawRad = spins ? yawRad + angle : yawRad;
};

/** Returns true when the object touches the mover, and writes `away`. */
const touches = (
  { x, z, yawRad }: Readonly<MoverPose>,
  { halfLength, radius }: Readonly<MoverTuning>,
  pos: Readonly<Vec3>,
  size: number
): boolean => {
  const dx = pos.x - x;
  const dz = pos.z - z;
  const reach = radius + size;
  const far = halfLength + reach;
  if (dx * dx + dz * dz > far * far) return false;
  const sin = detSin(yawRad);
  const cos = detCos(yawRad);
  const along = Math.max(
    -halfLength,
    Math.min(halfLength, dx * sin + dz * cos)
  );
  const sideX = dx - sin * along;
  const sideZ = dz - cos * along;
  const distance = Math.sqrt(sideX * sideX + sideZ * sideZ);
  if (distance > reach) return false;
  // In the exact center, there is no direction, so the object goes to the side.
  away.x = distance > 0 ? sideX / distance : cos;
  away.z = distance > 0 ? sideZ / distance : -sin;
  return true;
};

/** Gives the body at least `pushSpeed` away from the mover. */
const push = (
  body: RigidBody,
  vel: Readonly<Vec3>,
  pushSpeed: number,
  upSpeed: number
): number => {
  const missing = pushSpeed - (vel.x * away.x + vel.z * away.z);
  if (missing <= 0) return 0;
  const mass = body.mass();
  impulse.x = away.x * missing * mass;
  impulse.y = upSpeed * mass;
  impulse.z = away.z * missing * mass;
  body.applyImpulse(impulse, true);
  return missing * mass;
};

/**
 * The obstacles that push trucks: swinging, driving, turning or standing. The last truck that rammed the victim gets the
 * damage. Call it after `updateTraps`, which records the last ram of each truck.
 * AIDEV-NOTE: A mover has no collider and only gives speed, because a moving collider that presses a truck against a wall
 * makes the physics explode. The damage and the sound come only in the first tick of a contact.
 */
export const updateMovers = (
  tick: number,
  arena: Readonly<ArenaData>,
  trucks: readonly Truck[],
  movables: readonly Movable[],
  barrels: readonly Barrel[],
  before: Readonly<SimState>,
  shieldShare: number,
  events: SimEvent[]
): void => {
  if (!arena.movers) return;
  const { round } = arena;
  for (const mover of arena.movers) {
    const tuning = moverTuning(mover.look);
    const { pushSpeed, upSpeed, damageShare, height } = tuning;
    moverPose(mover, tick * DT, pose);
    moverPose(mover, (tick - 1) * DT, poseBefore);
    for (let i = 0; i < trucks.length; i++) {
      const truck = trucks[i];
      const { state, body } = truck;
      const { x, y, z } = state.pos;
      const floor = round
        ? roundFloorHeight(round, Math.sqrt(x * x + z * z))
        : 0;
      if (y - floor > height) continue;
      const old = touches(
        poseBefore,
        tuning,
        before.trucks[i].pos,
        TRUCK_RADIUS
      );
      if (!touches(pose, tuning, state.pos, TRUCK_RADIUS)) continue;
      const strength = push(body, state.vel, pushSpeed, old ? 0 : upSpeed);
      if (old || strength === 0) continue;
      const by = state.rammedTicks > 0 ? state.rammedBy : 0;
      const damage = state.maxHp * damageShare;
      const dmg = hurt(truck, by, damage, trucks, shieldShare, events);
      events.push({
        t: "wallHit",
        e: state.id,
        dmg,
        impulse: strength,
        pos: { ...state.pos },
      });
    }
    for (const { body, state, tuning: size } of movables) {
      if (state.pos.y > height + size.halfHeight) continue;
      if (!touches(pose, tuning, state.pos, size.halfWidth)) continue;
      push(body, state.vel, pushSpeed, 0);
    }
    for (const { body, state } of barrels) {
      if (state.phase === "gone") continue;
      if (!touches(pose, tuning, state.pos, obstacles.traps.barrel.radius)) {
        continue;
      }
      push(body, body.linvel(), pushSpeed, 0);
    }
  }
};
