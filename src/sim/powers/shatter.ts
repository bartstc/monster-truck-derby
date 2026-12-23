import { type TruckState } from "../types";
import { type CryoTuning, type Truck } from "../vehicle/truck";

/**
 * True when a ram of `dmg` breaks the ice of `target`: the attacker froze it, and the ram is strong enough for a Cryo
 * punch. `target` is the state before the ram.
 */
export const breaksIce = (
  cryo: CryoTuning | undefined,
  attackerId: number,
  target: Readonly<TruckState>,
  dmg: number
): boolean =>
  cryo !== undefined &&
  target.frozenTicks > 0 &&
  target.frozenBy === attackerId &&
  dmg >= cryo.minDamage;

/** Shatter: ends the freeze that this attacker made. Returns the factor for the damage: 1 without the bonus. */
export const spendFreeze = (
  attacker: Pick<Truck, "state" | "tuning">,
  target: TruckState,
  dmg: number
): number => {
  const { cryo } = attacker.tuning;
  if (!cryo || !breaksIce(cryo, attacker.state.id, target, dmg)) return 1;
  target.frozenTicks = 0;
  return 1 + cryo.shatterBonus;
};
