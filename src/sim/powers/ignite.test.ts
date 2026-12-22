import RAPIER, { type World } from "@dimforge/rapier3d-compat";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import combatData from "@/data/combat.json";
import cyberpunkTruck from "@/data/trucks/default.json";
import frostTruck from "@/data/trucks/frost.json";
import hadesTruck from "@/data/trucks/hades.json";
import { createCommand, createFlatArena, seconds } from "@/test-lib/run-sim";

import { initRapier } from "../rapier";
import { serializeGameState } from "../serialize/game-state";
import { Sim } from "../sim";
import { type SimEvent, type SimState } from "../types";
import {
  copyTruckState,
  createTruck,
  createTruckState,
  type Truck,
  type TruckTuning,
} from "../vehicle/truck";

import { createTrails, startPower, updatePowers } from "./update-powers";

const { ignite } = hadesTruck;
const TELEGRAPH = seconds(ignite.telegraphSeconds);
const BURN = seconds(ignite.burnSeconds);
const HADES = 1;
const RIVAL = 2;
const THIRD = 3;
const ENEMY_HADES = 4;

type Hit = [a: number, b: number, dmg?: number];

/** Trucks without physics steps. The test gives the hits of each tick. */
interface Match {
  trucks: Truck[];
  /** Runs one tick and returns its events, without the hits. */
  tick: (...hits: Hit[]) => SimEvent[];
  wait: (ticks: number) => void;
  /** Starts Ignite and waits until the active time. */
  activate: (id: number) => void;
}

let world: World | undefined;

const createMatch = (first: TruckTuning = hadesTruck): Match => {
  const created = new RAPIER.World({ x: 0, y: 0, z: 0 });
  world = created;
  const spawns = [first, cyberpunkTruck, cyberpunkTruck, hadesTruck].map(
    (tuning, i) => ({
      type: "test",
      tuning,
      point: { x: i * 20, y: 1.4, z: 0, yawRad: 0 },
    })
  );
  const create = () =>
    spawns.map((spawn, i) => createTruckState(i + 1, spawn, spawns.length));
  const trucks = create().map((state, i) =>
    createTruck(created, state, spawns[i].tuning)
  );
  const prev: SimState = {
    tick: 0,
    rng: { seed: 1 },
    trucks: create(),
    pads: [],
    trails: createTrails(),
    movables: [],
  };

  const trails = createTrails();

  const tick = (...hits: Hit[]): SimEvent[] => {
    trucks.forEach(({ state }, i) => copyTruckState(state, prev.trucks[i]));
    const events: SimEvent[] = hits.map(([a, b, dmg = 50]) => ({
      t: "hit",
      a,
      b,
      dmg,
      impulse: 0,
      crush: false,
      pos: { x: 0, y: 0, z: 0 },
    }));
    updatePowers(trucks, prev, trails, combatData, events);
    return events.slice(hits.length);
  };
  const wait = (count: number): void => {
    for (let i = 0; i < count; i++) tick();
  };
  const activate = (id: number): void => {
    startPower(trucks[id - 1], createCommand({ power: true }), []);
    wait(TELEGRAPH);
  };
  return { trucks, tick, wait, activate };
};

const stateOf = ({ trucks }: Match, id: number) => trucks[id - 1].state;

describe("Ignite", () => {
  beforeAll(initRapier);
  afterEach(() => {
    world?.free();
    world = undefined;
  });

  it("does not ignite in the telegraph, and ignites from the first active tick", () => {
    const match = createMatch();
    startPower(match.trucks[0], createCommand({ power: true }), []);
    for (let i = 0; i < TELEGRAPH; i++) {
      expect(match.tick([HADES, RIVAL])).toEqual([]);
    }
    expect(stateOf(match, RIVAL).fireTicks).toBe(0);

    const events = match.tick([HADES, RIVAL]);

    expect(events).toMatchObject([
      { t: "power", e: HADES, power: "ignite", radius: ignite.radius },
    ]);
    expect(stateOf(match, RIVAL).fireTicks).toBe(BURN - 1);
  });

  it("does not ignite after the active time, and then starts the cooldown", () => {
    const match = createMatch();
    match.activate(HADES);
    match.wait(seconds(ignite.activeSeconds));
    expect(stateOf(match, HADES).powerCooldownTicks).toBe(
      seconds(ignite.cooldownSeconds)
    );

    match.tick([HADES, RIVAL]);
    expect(stateOf(match, RIVAL).fireTicks).toBe(0);
  });

  it("needs the minimum damage", () => {
    const match = createMatch();
    match.activate(HADES);

    match.tick([HADES, RIVAL, ignite.minDamage - 0.1]);
    expect(stateOf(match, RIVAL).fireTicks).toBe(0);
    match.tick([HADES, RIVAL, ignite.minDamage]);
    expect(stateOf(match, RIVAL).fireTicks).toBeGreaterThan(0);
  });

  it("burns the set share of the HP, and the owner gets the damage", () => {
    const match = createMatch();
    const rival = stateOf(match, RIVAL);
    match.activate(HADES);

    match.tick([HADES, RIVAL]);
    match.wait(BURN + 10);

    const total = rival.maxHp * ignite.damageShare * ignite.burnSeconds;
    expect(rival.maxHp - rival.hp).toBeCloseTo(total);
    expect(stateOf(match, HADES).fireDealt).toBeCloseTo(total);
  });

  it("only extends the fire with a second punch, and sends no second event", () => {
    const match = createMatch();
    const rival = stateOf(match, RIVAL);
    match.activate(HADES);
    match.tick([HADES, RIVAL]);
    match.wait(seconds(1) - 1);

    expect(match.tick([HADES, RIVAL])).toEqual([]);
    expect(rival.fireTicks).toBe(BURN - 1);
    match.wait(BURN);

    const burned = ignite.burnSeconds + 1;
    expect(rival.maxHp - rival.hp).toBeCloseTo(
      rival.maxHp * ignite.damageShare * burned
    );
  });

  it("does half of the damage to a truck with a shield", () => {
    const match = createMatch();
    const rival = stateOf(match, RIVAL);
    rival.shieldTicks = BURN * 2;
    match.activate(HADES);

    match.tick([HADES, RIVAL]);
    match.wait(BURN);

    expect(rival.maxHp - rival.hp).toBeCloseTo(
      rival.maxHp *
        ignite.damageShare *
        ignite.burnSeconds *
        combatData.powerups.shieldDamageShare
    );
  });

  it("does not ignite a frozen truck or a wreck", () => {
    const match = createMatch();
    stateOf(match, RIVAL).frozenTicks = seconds(2);
    stateOf(match, THIRD).hp = 0;
    match.activate(HADES);

    expect(match.tick([HADES, RIVAL], [HADES, THIRD])).toEqual([]);
    expect(stateOf(match, RIVAL).fireTicks).toBe(0);
    expect(stateOf(match, THIRD).fireTicks).toBe(0);
  });

  it("continues to burn after its owner is a wreck, and gives the owner the elimination", () => {
    const match = createMatch();
    match.activate(HADES);
    match.tick([HADES, RIVAL]);
    stateOf(match, HADES).hp = 0;
    stateOf(match, RIVAL).hp = 0.01;

    expect(match.tick()).toEqual([{ t: "eliminated", e: RIVAL, by: HADES }]);
    expect(stateOf(match, RIVAL).fireTicks).toBe(0);
  });

  describe("spread", () => {
    /** The rival burns, and the active time of Hades is over. */
    const createFire = (tuning?: TruckTuning): Match => {
      const match = createMatch(tuning);
      match.activate(HADES);
      match.tick([HADES, RIVAL]);
      stateOf(match, HADES).powerTicks = 0;
      return match;
    };

    it.each<[string, Hit]>([
      ["the burning truck hits", [RIVAL, THIRD]],
      ["a different truck hits the burning truck", [THIRD, RIVAL]],
    ])("gives the remaining time when %s", (_, hit) => {
      const match = createFire();
      match.wait(seconds(2));

      expect(match.tick(hit)).toEqual([]);

      const third = stateOf(match, THIRD);
      expect(third.fireTicks).toBe(stateOf(match, RIVAL).fireTicks);
      expect(third.fireTicks).toBeGreaterThan(0);
      expect(third.fireOwner).toBe(HADES);
    });

    it("needs the minimum damage", () => {
      const match = createFire();
      match.tick([RIVAL, THIRD, ignite.minDamage - 0.1]);
      expect(stateOf(match, THIRD).fireTicks).toBe(0);
    });

    it("stops when less than the minimum time remains", () => {
      const match = createFire();
      const min = seconds(ignite.spreadMinRemainingSeconds);
      stateOf(match, RIVAL).fireTicks = min - 1;
      match.tick([RIVAL, THIRD]);
      expect(stateOf(match, THIRD).fireTicks).toBe(0);

      stateOf(match, RIVAL).fireTicks = min;
      match.tick([RIVAL, THIRD]);
      expect(stateOf(match, THIRD).fireTicks).toBe(min - 1);
    });

    it("does not go to the owner, but goes to an enemy Hades", () => {
      const match = createFire();
      match.tick([RIVAL, HADES], [RIVAL, ENEMY_HADES]);
      expect(stateOf(match, HADES).fireTicks).toBe(0);
      expect(stateOf(match, ENEMY_HADES).fireTicks).toBeGreaterThan(0);
    });

    it("does nothing when the data turns it off", () => {
      const match = createFire({
        ...hadesTruck,
        ignite: { ...ignite, spread: false },
      });
      match.tick([RIVAL, THIRD]);
      expect(stateOf(match, THIRD).fireTicks).toBe(0);
    });

    it("ends each fire 10 s after the start of the active time at the latest", () => {
      const match = createMatch();
      match.activate(HADES);
      const limit = seconds(ignite.activeSeconds + ignite.burnSeconds);
      // The trucks hit each other in each tick.
      const all: Hit[] = [
        [HADES, RIVAL],
        [RIVAL, THIRD],
        [THIRD, RIVAL],
      ];
      for (let i = 0; i < limit; i++) match.tick(...all);
      expect(stateOf(match, RIVAL).fireTicks).toBe(0);
      expect(stateOf(match, THIRD).fireTicks).toBe(0);
    });

    it("gives the same result in any order of the hits", () => {
      const run = (order: (hits: Hit[]) => Hit[]) => {
        const match = createFire();
        match.activate(ENEMY_HADES);
        match.tick(
          ...order([
            [RIVAL, THIRD],
            [ENEMY_HADES, THIRD],
            [THIRD, ENEMY_HADES],
          ])
        );
        const fires = match.trucks.map(({ state }) => [
          state.fireTicks,
          state.fireOwner,
        ]);
        world?.free();
        world = undefined;
        return fires;
      };
      const fires = run((hits) => hits);

      expect(run((hits) => hits.toReversed())).toEqual(fires);
      // The later end wins, and its owner gets the damage.
      expect(fires[THIRD - 1]).toEqual([BURN - 1, ENEMY_HADES]);
      // The third truck did not burn before this tick, so it passes nothing on.
      expect(fires[ENEMY_HADES - 1][0]).toBe(0);
    });
  });
});

describe("Ignite in the sim", () => {
  const createSim = (
    distance = 20,
    pads: { x: number; z: number }[] = []
  ): Promise<Sim> =>
    Sim.create({
      seed: 1,
      arena: createFlatArena({ pads }),
      combat: combatData,
      trucks: [
        {
          type: "hades",
          tuning: structuredClone(hadesTruck),
          point: { x: 0, y: 1.4, z: 0, yawRad: 0 },
        },
        {
          type: "default",
          tuning: structuredClone(cyberpunkTruck),
          point: { x: 0, y: 1.4, z: distance, yawRad: Math.PI / 2 },
        },
      ],
    });

  it("ignites the truck that Hades rams, in the same way in each run", async () => {
    const run = async () => {
      const sim = await createSim();
      let burned = false;
      for (let i = 0; i < seconds(5); i++) {
        sim.step([createCommand({ throttle: 1, power: i === 0 })]);
        burned ||= sim.curr.trucks[1].fireTicks > 0;
      }
      const state = serializeGameState(sim.curr);
      sim.dispose();
      return { burned, state };
    };

    const first = await run();

    expect(first.burned).toBe(true);
    expect((await run()).state).toEqual(first.state);
  });

  it.each([0, seconds(3)])(
    "ends the fire at a repair, also with %i ticks of poison",
    async (poisonTicks) => {
      const sim = await createSim(20, [{ x: 0, z: 20 }]);
      const [, rival] = sim.curr.trucks;
      sim.curr.pads[0].kind = "repair";
      rival.fireTicks = BURN;
      rival.fireOwner = HADES;
      rival.poisonTicks[0] = poisonTicks;
      rival.poisonOwners[0] = HADES;

      sim.step([]);
      sim.dispose();

      expect(rival.fireTicks).toBe(0);
    }
  );

  it("loses the power to an EMP, but the fire stays", async () => {
    const { emp } = cyberpunkTruck;
    const sim = await createSim(emp.radius / 2);
    const [hades, rival] = sim.curr.trucks;
    rival.fireTicks = BURN;
    rival.fireOwner = HADES;
    const charge = seconds(emp.chargeSeconds);
    for (let i = 0; i < charge; i++) {
      const power = i === 0;
      sim.step([
        createCommand({ power }),
        createCommand({ entity: RIVAL, power }),
      ]);
    }
    sim.dispose();

    expect(hades.powerTicks).toBe(0);
    expect(hades.powerCooldownTicks).toBeGreaterThan(0);
    expect(rival.fireTicks).toBe(BURN - charge);
  });
});

describe("Freeze", () => {
  it("ends the fire of the target", async () => {
    await initRapier();
    const match = createMatch(frostTruck);
    const rival = stateOf(match, RIVAL);
    rival.fireTicks = BURN;
    rival.fireOwner = ENEMY_HADES;
    rival.chillTicks = seconds(1);
    stateOf(match, HADES).powerTicks = seconds(2);

    match.tick([HADES, RIVAL]);
    world?.free();
    world = undefined;

    expect(rival.frozenTicks).toBeGreaterThan(0);
    expect(rival.fireTicks).toBe(0);
  });
});
