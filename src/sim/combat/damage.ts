import { detPow } from "../math/det";

/** The data in `src/data/combat.json`. Speeds in m/s. */
export interface CombatTuning {
  damage: {
    base: number;
    /** A slower contact gives no damage. */
    minClosingSpeed: number;
    speedExponent: number;
    /** A hit into the side of a truck gives more damage by this share. */
    sideBonus: number;
    /** The share of the damage that an attacker gets, if it does not hit with its nose. */
    selfShare: number;
    /** After damage, the same two trucks give no damage for this time. One landing has many contacts. */
    cooldownSeconds: number;
  };
  crush: {
    multiplier: number;
    minFallSpeed: number;
    /** The attacker can be this much below the roof of the defender. */
    roofToleranceM: number;
    /** The minimum vertical part of the contact direction. */
    minNormalY: number;
  };
  knockback: {
    /** The hit truck gets this speed for each point of damage, in m/s. */
    speedPerDamage: number;
    maxSpeed: number;
    /** The share of the speed that goes up. */
    upShare: number;
  };
  powerups: {
    /** A truck takes a powerup when its center is this near to the pad, on the floor plane. In m. */
    radius: number;
    /** A truck higher than this above the floor does not take a powerup on the floor. In m. */
    maxHeight: number;
    /** The largest height difference between a truck and a powerup in the air. In m. */
    airReach: number;
    respawnSeconds: number;
    repairHp: number;
    shieldSeconds: number;
    /** The share of the damage that a truck with a shield gets. */
    shieldDamageShare: number;
    speedSeconds: number;
    /** The top speed and the engine force increase by this share. */
    speedShare: number;
  };
  landing: {
    /** A slower landing has no event. In m/s. */
    minFallSpeed: number;
  };
  fire: {
    /** A truck burns below this share of its maximum HP. */
    hpShare: number;
    damagePerSecond: number;
  };
  stun: {
    /** After a stun, a new stun cannot start for this time. It prevents a lock. */
    immuneSeconds: number;
  };
  wall: {
    share: number;
    minSpeed: number;
    /** From this closing speed a wall contact sends `wallHit` with `dmg` 0, for the sound only. */
    soundMinSpeed: number;
    /** A contact with a larger vertical part is a floor or a ramp, and not a wall. */
    maxNormalY: number;
  };
}

/**
 * The damage of one hit. `nose` is 1 for a hit with the nose of the attacker. `side` is 1 for a hit into the side of
 * the defender.
 */
export const hitDamage = (
  closingSpeed: number,
  nose: number,
  side: number,
  massRatio: number,
  tuning: CombatTuning["damage"]
): number =>
  tuning.base *
  detPow(closingSpeed - tuning.minClosingSpeed, tuning.speedExponent) *
  (0.5 + 0.5 * nose) *
  (1 + tuning.sideBonus * side) *
  Math.sqrt(massRatio);
