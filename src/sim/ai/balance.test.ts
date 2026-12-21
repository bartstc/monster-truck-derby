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
      // AIDEV-NOTE: The spawn order turns with the seed, so that no type keeps a good spawn point.
      const sim = await Sim.create({
        seed,
        arena: createFlatArena(junkyard),
        combat: combatData,
        trucks: TYPES.map((entry, i) => ({
          type: entry.type,
          tuning: structuredClone(entry.tuning),
          point: junkyard.spawns[(i + seed) % junkyard.spawns.length],
        })),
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
