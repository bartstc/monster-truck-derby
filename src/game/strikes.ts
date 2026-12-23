import {
  type Stars,
  type StrikeLabel,
  type StrikePaintTuning,
} from "@/render/strike-paint";
import { DT } from "@/sim/constants";
import { dot, forwardOf, leftOf, length, setDifference } from "@/sim/math/vec";
import { breaksIce } from "@/sim/powers/shatter";
import { isActive } from "@/sim/powers/warned-power";
import {
  type EntityId,
  type SimEvent,
  type SimState,
  type TruckState,
  type Vec3,
} from "@/sim/types";
import { type TruckTuning } from "@/sim/vehicle/truck";

export type StrikeId =
  | "doubleWreck"
  | "wrecked"
  | "doubleFlip"
  | "crushed"
  | "domino"
  | "flip"
  | "splat"
  | "powerHit"
  | "airMail"
  | "tBone"
  | "headOn"
  | "slam";

interface StrikeRule extends StrikeLabel {
  /** When several strikes match, the highest value wins. */
  priority: number;
}

/** The data in `src/data/strikes.json`. */
export interface StrikeTuning extends StrikePaintTuning {
  /** The share of the maximum HP of the target that gives this number of stars. Less than `1` gives no strike. */
  starsByDamageShare: Record<Stars, number>;
  /** A late result (flip, wall, third truck) counts for this time after the last strike on the target. */
  upgradeWindowTicks: number;
  /** After a strike, a new contact with the same target gives no strike for this time. */
  sameTargetCooldownTicks: number;
  doubleWreckTicks: number;
  /** The largest angle between the nose of the player and the side axis of the target. */
  tBoneDegrees: number;
  /** Both trucks drive forward at this speed or faster, in m/s. */
  headOnMinSpeed: number;
  /** A target that is slower is not thrown, so a wall or a third truck does not count. In m/s. */
  thrownMinSpeed: number;
  flipDegrees: number;
  doubleFlipDegrees: number;
  strikes: Record<StrikeId, StrikeRule>;
}

export interface Strike {
  id: StrikeId;
  stars: Stars;
}

interface Target {
  /** The share of the maximum HP that the last strike took. The stars of the late results use it. */
  share: number;
  strikeTick: number;
  /** The priority of the last strike on this truck. A late result must be higher. */
  priority: number;
  /** Late results count until this tick. */
  untilTick: number;
  /** The turn around the length axis and the side axis since the wheels left the ground, in rad. */
  roll: number;
  pitch: number;
}

// Scratch objects. Each function fills them before it reads them.
const forward: Vec3 = { x: 0, y: 0, z: 0 };
const axis: Vec3 = { x: 0, y: 0, z: 0 };
const offset: Vec3 = { x: 0, y: 0, z: 0 };

const radians = (degrees: number): number => (degrees * Math.PI) / 180;

const wheelsOnGround = ({ wheels }: Readonly<TruckState>): number => {
  let count = 0;
  for (const wheel of wheels) if (wheel.contact) count += 1;
  return count;
};

/** True when `pos` is in the front quarter of the truck. */
const isFront = (truck: Readonly<TruckState>, pos: Readonly<Vec3>): boolean => {
  setDifference(pos, truck.pos, offset);
  forwardOf(truck.rot, axis);
  const ahead = dot(offset, axis);
  leftOf(truck.rot, axis);
  return ahead > Math.abs(dot(offset, axis));
};

/** True when a ram has the power of the player in it. The ball and the blades have their own event. */
const carriesPower = (
  tuning: TruckTuning,
  player: Readonly<TruckState>,
  target: Readonly<TruckState>,
  dmg: number
): boolean => {
  const { thunder, stampede, cryo, sting, ignite, plow, fullSend } = tuning;
  if (breaksIce(cryo, player.id, target, dmg)) return true;
  // The launch of Full Send and the overspeed after it.
  if (fullSend) return player.launchX !== 0 || player.launchZ !== 0;
  const warned = ignite ?? plow;
  if (warned && !isActive(player, warned)) return false;
  if (plow) return true;
  const punch = thunder ?? stampede ?? cryo ?? sting ?? ignite;
  return punch !== undefined && player.powerTicks > 0 && dmg >= punch.minDamage;
};

/**
 * Finds the strikes of the player in one match. It only reads the state and the events of the sim.
 * AIDEV-NOTE: One tick gives one strike at most. A contact gives a strike at once. Then the target stays under
 * observation, because a flip, a wall or a third truck comes later and paints over the first callout.
 */
export class StrikeTracker {
  /** The same index as `SimState.trucks`. */
  private readonly targets: Target[];
  private best: Strike | null = null;
  private shown: Strike | null = null;
  /** The callout is on the screen until this tick. */
  private shownUntil = 0;
  private lastKoTick = -Infinity;

  constructor(
    private readonly tuning: StrikeTuning,
    private readonly playerId: EntityId,
    private readonly playerTuning: TruckTuning,
    truckCount: number
  ) {
    this.targets = Array.from({ length: truckCount }, () => ({
      share: 0,
      strikeTick: -Infinity,
      priority: 0,
      untilTick: -1,
      roll: 0,
      pitch: 0,
    }));
  }

  /** Run it one time after each step. `prev` is the state before the step. Returns the strike to show, or null. */
  update(
    prev: Readonly<SimState>,
    curr: Readonly<SimState>,
    events: readonly Readonly<SimEvent>[]
  ): Strike | null {
    for (const event of events) {
      if (event.t === "eliminated" && event.by === this.playerId) {
        this.ko(event.e, curr.tick);
      }
      if (
        (event.t === "hit" || event.t === "powerHit") &&
        event.a === this.playerId
      ) {
        this.contact(event, prev, curr);
      }
    }
    for (const event of events) this.lateResult(event, prev, curr.tick);
    this.turns(curr);

    const { best, tuning } = this;
    this.best = null;
    if (!best) return null;
    const { inTicks, holdTicks, outTicks } = tuning.callout[best.stars];
    this.shown = best;
    this.shownUntil = curr.tick + inTicks + holdTicks + outTicks;
    return best;
  }

  private ko(id: EntityId, tick: number): void {
    const target = this.targets[id - 1];
    const double = tick - this.lastKoTick <= this.tuning.doubleWreckTicks;
    this.lastKoTick = tick;
    target.untilTick = -1;
    this.offer(double ? "doubleWreck" : "wrecked", target.share, tick);
  }

  private contact(
    event: Readonly<Extract<SimEvent, { t: "hit" | "powerHit" }>>,
    prev: Readonly<SimState>,
    curr: Readonly<SimState>
  ): void {
    const { tuning } = this;
    const { tick } = curr;
    const before = prev.trucks[event.b - 1];
    const after = curr.trucks[event.b - 1];
    // A wreck gives no strike, and `ko` has the hit that makes the wreck.
    if (after.hp === 0) return;
    const target = this.targets[event.b - 1];
    if (tick - target.strikeTick < tuning.sameTargetCooldownTicks) return;
    // AIDEV-NOTE: `dmg` does not include the shield or the spikes of Nomad, so the lost HP is the limit.
    const share = Math.min(event.dmg, before.hp - after.hp) / after.maxHp;
    if (share < tuning.starsByDamageShare[1]) return;

    const id =
      event.t === "powerHit"
        ? "powerHit"
        : this.classify(event, prev.trucks[this.playerId - 1], before);
    // A new contact starts again, also when it is weaker than the last strike.
    target.untilTick = -1;
    target.share = share;
    target.roll = 0;
    target.pitch = 0;
    this.record(id, target, tick);
  }

  /** The strike of a ram, from the strongest to the weakest. The states are from before the contact. */
  private classify(
    { crush, dmg, pos }: Readonly<Extract<SimEvent, { t: "hit" }>>,
    player: Readonly<TruckState>,
    target: Readonly<TruckState>
  ): StrikeId {
    const { tBoneDegrees, headOnMinSpeed } = this.tuning;
    if (crush) return "crushed";
    if (carriesPower(this.playerTuning, player, target, dmg)) return "powerHit";
    if (wheelsOnGround(player) === 0) return "airMail";
    if (player.speed <= 0 || !isFront(player, pos)) return "slam";
    forwardOf(player.rot, forward);
    leftOf(target.rot, axis);
    if (Math.abs(dot(forward, axis)) >= Math.cos(radians(tBoneDegrees))) {
      return "tBone";
    }
    const fast = Math.min(player.speed, target.speed) >= headOnMinSpeed;
    forwardOf(target.rot, axis);
    const opposite = dot(forward, axis) < 0;
    return fast && opposite && isFront(target, pos) ? "headOn" : "slam";
  }

  /** The target hits a wall or a third truck. */
  private lateResult(
    event: Readonly<SimEvent>,
    prev: Readonly<SimState>,
    tick: number
  ): void {
    if (event.t !== "wallHit" && event.t !== "hit") return;
    const id = event.t === "hit" ? event.a : event.e;
    if (id === this.playerId) return;
    if (event.t === "hit" && event.b === this.playerId) return;
    const target = this.targets[id - 1];
    // The tick of the strike does not count, because the target was not thrown before it.
    if (tick > target.untilTick || tick === target.strikeTick) return;
    if (length(prev.trucks[id - 1].vel) < this.tuning.thrownMinSpeed) return;
    this.record(event.t === "hit" ? "domino" : "splat", target, tick);
  }

  /** Adds the turn of each target in this tick, and finds the flips. */
  private turns({ tick, trucks }: Readonly<SimState>): void {
    const { flipDegrees, doubleFlipDegrees } = this.tuning;
    for (let i = 0; i < trucks.length; i++) {
      const target = this.targets[i];
      if (tick > target.untilTick) continue;
      const { angVel, rot, selfRightPhase, wheels } = trucks[i];
      // The self-righting turns the truck too, but it is not a flip.
      if (selfRightPhase === "righting" || trucks[i].hp === 0) {
        target.untilTick = -1;
        continue;
      }
      if (wheelsOnGround(trucks[i]) === wheels.length) {
        target.roll = 0;
        target.pitch = 0;
        continue;
      }
      // AIDEV-NOTE: Only the axes of the body that turn it over. A spin on the spot turns around the up axis.
      forwardOf(rot, axis);
      target.roll += dot(angVel, axis) * DT;
      leftOf(rot, axis);
      target.pitch += dot(angVel, axis) * DT;
      const turn = Math.hypot(target.roll, target.pitch);
      if (turn >= radians(doubleFlipDegrees)) {
        this.record("doubleFlip", target, tick);
      } else if (turn >= radians(flipDegrees)) {
        this.record("flip", target, tick);
      }
    }
  }

  /** A strike on a target. A late result must be stronger than the last strike on this target. */
  private record(id: StrikeId, target: Target, tick: number): void {
    const { strikes, upgradeWindowTicks } = this.tuning;
    const { priority } = strikes[id];
    if (tick <= target.untilTick && priority <= target.priority) return;
    target.priority = priority;
    target.strikeTick = tick;
    target.untilTick = tick + upgradeWindowTicks;
    this.offer(id, target.share, tick);
  }

  /** Keeps the strongest strike of the tick. A weaker one never covers the callout on the screen. */
  private offer(id: StrikeId, share: number, tick: number): void {
    const { strikes } = this.tuning;
    const { priority } = strikes[id];
    const stars = this.starsOf(id, share);
    const { best, shown } = this;
    if (best && strikes[best.id].priority >= priority) return;
    if (shown && tick < this.shownUntil) {
      const covered = strikes[shown.id].priority;
      if (priority < covered) return;
      if (priority === covered && stars < shown.stars) return;
    }
    this.best = { id, stars };
  }

  private starsOf(id: StrikeId, share: number): Stars {
    const { starsByDamageShare, strikes } = this.tuning;
    const { minStars, maxStars } = strikes[id];
    let earned = 1;
    if (share >= starsByDamageShare[2]) earned = 2;
    if (share >= starsByDamageShare[3]) earned = 3;
    const stars = Math.min(maxStars, Math.max(minStars, earned));
    if (stars >= 3) return 3;
    return stars === 2 ? 2 : 1;
  }
}
