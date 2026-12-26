import matchData from "@/data/match.json";
import { type MatchStart } from "@/net/protocol/messages";
import { type EntityId } from "@/sim/types";
import { type Difficulty, useSetupStore } from "@/ui/stores/setup-store";

import { type MatchParams } from "./match-params";

/** The start values of a match. All players of an online match have the same values, except `localId`. */
export interface MatchPlan {
  seed: number;
  arenaId: string;
  maxHp: number;
  difficulty: Difficulty;
  /** The type of each truck. The index is the id - 1. */
  types: string[];
  names: string[];
  /** The truck of this player. */
  localId: EntityId;
}

const { trucks } = matchData;

// The types of the bots turn with the seed, because there are more types than spawn points.
const botType = (index: number, seed: number): string =>
  trucks[(index + seed) % trucks.length].type;

/** The player has the first spawn, and the bots have the next spawns. */
export const planOffline = ({ seed, dummies }: MatchParams): MatchPlan => {
  const { truckType, bots, arenaId, maxHp, difficulty } =
    useSetupStore.getState();
  const count = 1 + (dummies ? matchData.dummySpawns.length : bots);
  return {
    seed,
    arenaId,
    maxHp,
    difficulty,
    types: Array.from({ length: count }, (_, i) =>
      i === 0 ? truckType : botType(i, seed)
    ),
    names: Array.from({ length: count }, (_, i) =>
      i === 0 ? "You" : `Bot ${i}`
    ),
    localId: 1,
  };
};

export const planOnline = (
  { seed, setup, slots }: Readonly<MatchStart>,
  localIndex: number
): MatchPlan => ({
  seed,
  arenaId: setup.arena,
  maxHp: setup.maxHp,
  difficulty: setup.difficulty,
  // The relay does not know the trucks, so an unknown type gets the type of a bot.
  types: slots.map(
    ({ truck }, i) =>
      trucks.find((t) => t.type === truck)?.type ?? botType(i, seed)
  ),
  names: slots.map(({ name }, i) => (i === localIndex ? "You" : name)),
  localId: localIndex + 1,
});
