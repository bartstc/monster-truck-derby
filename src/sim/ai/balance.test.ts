import { describe, expect, it } from "vitest";

import aiData from "@/data/ai.json";
import junkyard from "@/data/arenas/junkyard.json";
import combatData from "@/data/combat.json";
import { TRUCK_TYPES } from "@/game/truck-types";
import { createFlatArena, seconds } from "@/test-lib/run-sim";

import { winnerOf } from "../match/winner-of";
import { Sim } from "../sim";

import { Bots } from "./bots";

const TYPES = Object.entries(TRUCK_TYPES).map(([type, tuning]) => ({
  type,
  tuning,
}));

describe("Character balance", () => {
  it("no type wins more than 60% of the matches between bots of equal difficulty", async () => {
    const matches = 48;
    const wins = new Map<string, number>();
    let decided = 0;
    for (let seed = 1; seed <= matches; seed++) {
      // AIDEV-NOTE: The types turn with the seed, so that no type keeps a good spawn point. There are more types than
      // spawn points, so one type is absent in each match.
      const sim = await Sim.create({
        seed,
        arena: createFlatArena(junkyard),
        combat: combatData,
        trucks: junkyard.spawns.map((point, i) => {
          const { type, tuning } = TYPES[(i + seed) % TYPES.length];
          return { type, tuning: structuredClone(tuning), point };
        }),
      });
      const bots = new Bots(aiData, junkyard, {
        seed,
        ids: sim.curr.trucks.map((t) => t.id),
        humanId: 0,
        difficulty: "normal",
        truckCount: sim.curr.trucks.length,
      });
      for (let i = 0; i < seconds(180) && winnerOf(sim.curr) === 0; i++) {
        bots.think(sim.curr, sim.events);
        sim.step(bots.commands);
      }
      const winner = winnerOf(sim.curr);
      if (winner > 0) {
        const truck = sim.curr.trucks.find((t) => t.id === winner);
        if (truck) {
          wins.set(truck.type, (wins.get(truck.type) ?? 0) + 1);
          decided += 1;
        }
      }
      sim.dispose();
    }
    expect(decided).toBeGreaterThan(matches * 0.8);
    expect(Math.max(...wins.values())).toBeLessThanOrEqual(decided * 0.6);
  }, 600_000);
});
