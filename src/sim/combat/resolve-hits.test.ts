import { describe, expect, it } from "vitest";

import combatData from "@/data/combat.json";
import {
  createCommand,
  createDrive,
  createMatch,
  hold,
  seconds,
} from "@/test-lib/run-sim";

import { type Sim } from "../sim";
import { type InputCommand, type SimEvent } from "../types";

type Hit = Extract<SimEvent, { t: "hit" }>;

const FULL = { throttle: 1 };
const SIDEWAYS = Math.PI / 2;
const RAMP = { x: 0, z: 30, yawRad: 0, width: 8, length: 9, height: 2.4 };

/** Runs the sim until the first event of this type. */
const runUntil = <T extends SimEvent["t"]>(
  sim: Sim,
  type: T,
  keys: Partial<InputCommand>[],
  limit = seconds(10)
): Extract<SimEvent, { t: T }> | undefined => {
  const commands = keys.map((held, i) =>
    createCommand({ entity: i + 1, ...held })
  );
  for (let i = 0; i < limit; i++) {
    sim.step(commands);
    const found = sim.events.find(
      (event): event is Extract<SimEvent, { t: T }> => event.t === type
    );
    if (found) return found;
  }
  return undefined;
};

/** Drives the first truck into the second one, which stands at `z` and looks to `yawRad`. */
const ram = async (z: number, yawRad: number): Promise<Hit | undefined> => {
  const sim = await createMatch([{}, { z, yawRad }]);
  const hit = runUntil(sim, "hit", [FULL]);
  sim.dispose();
  return hit;
};

describe("hits", () => {
  it("damages the truck that stands, and not the nose of the other one", async () => {
    const sim = await createMatch([{}, { z: 45, yawRad: Math.PI }]);

    const hit = runUntil(sim, "hit", [FULL]);

    const [attacker, defender] = sim.curr.trucks;
    expect(hit).toMatchObject({ a: 1, b: 2, crush: false });
    expect(hit?.impulse).toBeGreaterThan(0);
    expect(defender.hp).toBeCloseTo(defender.maxHp - (hit?.dmg ?? 0));
    expect(attacker.hp).toBeGreaterThan(attacker.maxHp * 0.98);
    sim.dispose();
  });

  it("takes 10% to 25% of the HP with a good ram", async () => {
    const hit = await ram(45, Math.PI);

    expect(hit?.dmg).toBeGreaterThan(100);
    expect(hit?.dmg).toBeLessThan(250);
  });

  it("gives more damage at a higher speed", async () => {
    const slow = await ram(15, Math.PI);
    const fast = await ram(60, Math.PI);

    expect(fast?.dmg).toBeGreaterThan((slow?.dmg ?? Infinity) * 1.5);
  });

  it("gives more damage into the side than into the nose", async () => {
    const nose = await ram(45, Math.PI);
    const side = await ram(45, SIDEWAYS);

    expect(side?.dmg).toBeGreaterThan((nose?.dmg ?? Infinity) * 1.2);
  });

  it("damages both trucks equally when they meet with their noses", async () => {
    const sim = await createMatch([{}, { z: 45, yawRad: Math.PI }]);

    runUntil(sim, "hit", [FULL, FULL]);

    const [first, second] = sim.curr.trucks;
    expect(first.hp).toBeLessThan(first.maxHp);
    expect(Math.abs(first.hp - second.hp)).toBeLessThan(first.maxHp * 0.05);
    sim.dispose();
  });

  it("gives no damage for a slow push", async () => {
    const sim = await createMatch([{}, { z: 6 }]);

    const hit = runUntil(sim, "hit", [{ throttle: 0.15 }], seconds(6));

    expect(sim.curr.trucks[1].pos.z).toBeGreaterThan(6.1);
    expect(hit).toBeUndefined();
    sim.dispose();
  });

  it("damages the truck at a fast wall, but not at a slow wall", async () => {
    const fast = await createDrive({}, { halfSize: 40 });
    const slow = await createDrive({ z: 35 }, { halfSize: 40 });

    hold(fast, seconds(4), FULL);
    hold(slow, seconds(4), FULL);

    const { hp, maxHp } = fast.curr.trucks[0];
    expect(hp).toBeLessThan(maxHp);
    expect(hp).toBeGreaterThan(maxHp * 0.9);
    expect(slow.curr.trucks[0].hp).toBe(maxHp);
    fast.dispose();
    slow.dispose();
  });

  it("gives no damage for a landing on the floor", async () => {
    const sim = await createDrive({ y: 12 });

    const truck = hold(sim, seconds(4));

    expect(truck.hp).toBe(truck.maxHp);
    sim.dispose();
  });
});

describe("elimination", () => {
  it("leaves a wreck that does not drive, turn over or get more damage", async () => {
    // Without the push, so that the target stays in front of the player.
    const combat = structuredClone(combatData);
    combat.knockback.speedPerDamage = 0;
    const sim = await createMatch(
      [{}, { z: 30, yawRad: SIDEWAYS }],
      {},
      combat
    );
    const keys = [FULL, { throttle: 1, flip: true }];
    const wreck = sim.curr.trucks[1];
    let eliminated: SimEvent | undefined;
    for (let i = 0; i < 20 && !eliminated; i++) {
      // Back, and then forward again. The target stays in front of the player.
      eliminated =
        runUntil(sim, "eliminated", [FULL], seconds(2)) ??
        runUntil(sim, "eliminated", [{ throttle: -1 }], seconds(2));
    }
    expect(eliminated).toEqual({ t: "eliminated", e: 2, by: 1 });

    runUntil(sim, "hit", [{ throttle: -1 }, keys[1]], seconds(4));
    const { x, z } = wreck.pos;
    const later = runUntil(sim, "hit", keys, seconds(1));

    expect(later).toBeUndefined();
    expect(wreck.hp).toBe(0);
    expect(wreck.selfRightPhase).toBe("idle");
    expect(Math.hypot(wreck.pos.x - x, wreck.pos.z - z)).toBeLessThan(5);
    sim.dispose();
  });
});

describe("crush", () => {
  const ATTEMPTS = Array.from({ length: 20 }, (_, i) => ({
    x: ((i % 5) - 2) * 0.3,
    z: -5 - (i % 4) * 4,
    throttle: 0.8 + (i % 3) * 0.1,
    yawRad: i * 0.9,
    offset: ((i % 7) - 3) * 0.25,
  }));
  const ROOF_HEIGHT = 4;

  /** Where the truck falls to the height of a truck on a roof. */
  const findLanding = async ({
    x,
    z,
    throttle,
  }: (typeof ATTEMPTS)[number]): Promise<{ x: number; z: number }> => {
    const sim = await createDrive({ x, z }, { ramps: [RAMP] });
    const { pos } = hold(
      sim,
      seconds(10),
      { throttle },
      ({ pos: { y }, vel }) => vel.y < -4 && y < ROOF_HEIGHT
    );
    const landing = { x: pos.x, z: pos.z };
    sim.dispose();
    return landing;
  };

  const jump = async (
    attempt: (typeof ATTEMPTS)[number]
  ): Promise<{ hits: Hit[]; hp: number }> => {
    const { x, z, throttle, yawRad, offset } = attempt;
    const landing = await findLanding(attempt);
    const target = { x: landing.x, z: landing.z + offset, yawRad };
    const sim = await createMatch([{ x, z }, target], { ramps: [RAMP] });
    const hits: Hit[] = [];
    const commands = [createCommand({ throttle })];
    let left = seconds(10);
    for (let i = 0; i < left; i++) {
      sim.step(commands);
      for (const event of sim.events) if (event.t === "hit") hits.push(event);
      // The landing is complete before the cooldown ends.
      const end = i + seconds(combatData.damage.cooldownSeconds);
      if (hits.length > 0) left = Math.min(left, end);
    }
    const { hp } = sim.curr.trucks[1];
    sim.dispose();
    return { hits, hp };
  };

  it("occurs in 18 of 20 landings from a ramp on a truck or more", async () => {
    const landings = await Promise.all(ATTEMPTS.map(jump));
    const crushes = landings.filter(({ hits }) => hits[0]?.crush);

    expect(crushes.length).toBeGreaterThanOrEqual(18);
  });

  it("gives damage one time for a landing, and more than a good ram", async () => {
    const { hits, hp } = await jump(ATTEMPTS[0]);
    const good = await ram(45, Math.PI);

    expect(hits).toHaveLength(1);
    expect(hits[0].dmg).toBeGreaterThan((good?.dmg ?? Infinity) * 1.3);
    expect(hits[0].dmg).toBeLessThan(450);
    expect(hp).toBeGreaterThan(0);
  });
});
