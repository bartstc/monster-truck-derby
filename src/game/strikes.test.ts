import { beforeEach, describe, expect, it } from "vitest";

import strikeData from "@/data/strikes.json";
import {
  type SimEvent,
  type SimState,
  type TruckState,
  type Vec3,
} from "@/sim/types";
import { createMatch } from "@/test-lib/run-sim";

import { StrikeTracker } from "./strikes";
import { TRUCK_TYPES } from "./truck-types";

const { upgradeWindowTicks, sameTargetCooldownTicks, doubleWreckTicks } =
  strikeData;
const HALF_TURN = { x: 0, y: 1, z: 0, w: 0 };
/** The truck looks to +X. */
const QUARTER_TURN = { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 };
const TICKS_PER_SECOND = 60;

/** The player (1) looks to +Z. Truck 2 is in front of it, and truck 3 is far away. */
class Match {
  curr: SimState;
  prev: SimState;
  private tracker: StrikeTracker;

  constructor(start: SimState, playerType = "junkburner") {
    this.curr = structuredClone(start);
    this.prev = structuredClone(start);
    this.tracker = new StrikeTracker(
      strikeData,
      1,
      TRUCK_TYPES[playerType],
      start.trucks.length
    );
  }

  truck(id: number): TruckState {
    return this.curr.trucks[id - 1];
  }

  /** One tick. `change` edits the state after the tick. */
  tick(events: SimEvent[] = [], change: () => void = () => undefined) {
    this.prev = structuredClone(this.curr);
    this.curr.tick += 1;
    change();
    return this.tracker.update(this.prev, this.curr, events);
  }

  wait(ticks: number) {
    for (let i = 0; i < ticks; i++) this.tick();
  }

  /** The player takes this share of the maximum HP of `b`. */
  ram(share: number, b = 2, crush = false) {
    const dmg = share * this.truck(b).maxHp;
    return this.tick([hit(1, b, dmg, this.front(), crush)], () => {
      this.truck(b).hp -= dmg;
    });
  }

  wreck(b: number) {
    const dmg = this.truck(b).hp;
    return this.tick(
      [hit(1, b, dmg, this.front()), { t: "eliminated", e: b, by: 1 }],
      () => {
        this.truck(b).hp = 0;
      }
    );
  }

  /** The truck turns around its length axis in the air. */
  roll(id: number, degrees: number) {
    const truck = this.truck(id);
    const ticks = 30;
    const speed = ((degrees / 180) * Math.PI * TICKS_PER_SECOND) / ticks;
    truck.angVel = { x: 0, y: 0, z: speed };
    for (const wheel of truck.wheels) wheel.contact = false;
    const strikes = [];
    for (let i = 0; i < ticks; i++) strikes.push(this.tick());
    truck.angVel = { x: 0, y: 0, z: 0 };
    return strikes.filter((strike) => strike !== null);
  }

  private front(): Vec3 {
    const { x, y, z } = this.truck(1).pos;
    return { x, y, z: z + 2.3 };
  }
}

const hit = (
  a: number,
  b: number,
  dmg: number,
  pos: Vec3 = { x: 0, y: 0, z: 0 },
  crush = false
): SimEvent => ({ t: "hit", a, b, dmg, impulse: 1, crush, pos });

const wallHit = (e: number): SimEvent => ({
  t: "wallHit",
  e,
  dmg: 0,
  impulse: 1,
  pos: { x: 0, y: 0, z: 0 },
});

describe("StrikeTracker", () => {
  let start: SimState;
  let match: Match;

  beforeEach(async () => {
    const sim = await createMatch([{ z: 0 }, { z: 4 }, { z: 60 }]);
    start = structuredClone(sim.curr);
    sim.dispose();
    for (const truck of start.trucks) {
      for (const wheel of truck.wheels) wheel.contact = true;
    }
    start.trucks[0].speed = 15;
    match = new Match(start);
  });

  it.each([
    [0.04, 1],
    [0.1, 2],
    [0.2, 3],
  ])("gives a damage share of %f %i stars", (share, stars) => {
    // A little more, because of the rounding.
    expect(match.ram(share + 0.001)).toEqual({ id: "slam", stars });
  });

  it("gives the same stars at a different maximum HP", () => {
    match.truck(2).maxHp = match.truck(2).hp = 4000;
    expect(match.ram(0.11)).toEqual({ id: "slam", stars: 2 });
  });

  it("gives no strike for a weak hit or for the hit of a bot", () => {
    expect(match.ram(0.03)).toBeNull();
    expect(match.tick([hit(2, 1, 300)])).toBeNull();
  });

  it("gives no strike when the target loses no HP, as with the spikes of Nomad", () => {
    expect(match.tick([hit(1, 2, 300)])).toBeNull();
  });

  it("finds a T-Bone at the side of the target", () => {
    match.truck(2).rot = { ...QUARTER_TURN };
    expect(match.ram(0.05)).toEqual({ id: "tBone", stars: 1 });
  });

  it("finds a Head-On only when both trucks are fast", () => {
    match.truck(2).rot = { ...HALF_TURN };
    expect(match.ram(0.05)?.id).toBe("slam");

    match = new Match(start);
    match.truck(2).rot = { ...HALF_TURN };
    match.truck(2).speed = 15;
    expect(match.ram(0.05)?.id).toBe("headOn");
  });

  it("finds an Air Mail when no wheel of the player touches the ground", () => {
    for (const wheel of match.truck(1).wheels) wheel.contact = false;
    expect(match.ram(0.05)?.id).toBe("airMail");
  });

  it("gives a crush two stars or more", () => {
    expect(match.ram(0.05, 2, true)).toEqual({ id: "crushed", stars: 2 });
  });

  it("finds a Power Hit in the launch of Full Send", () => {
    match.truck(1).launchZ = 1;
    expect(match.ram(0.05)).toEqual({ id: "powerHit", stars: 2 });
  });

  it("finds a Power Hit only in the active time of Plow", () => {
    match = new Match(start, "v8-truck");
    const { plow } = TRUCK_TYPES["v8-truck"];
    const activeTicks = (plow?.activeSeconds ?? 0) * TICKS_PER_SECOND;
    match.truck(1).powerTicks = activeTicks + 5;
    expect(match.ram(0.05)?.id).toBe("slam");
    match.wait(sameTargetCooldownTicks);
    match.truck(1).powerTicks = activeTicks;
    expect(match.ram(0.05)?.id).toBe("powerHit");
  });

  it("gives a wreck three stars, and a second wreck in time a Double Wreck", () => {
    expect(match.wreck(2)).toEqual({ id: "wrecked", stars: 3 });
    expect(match.wreck(3)).toEqual({ id: "doubleWreck", stars: 3 });
  });

  it("gives no Double Wreck when the second wreck is too late", () => {
    match.wreck(2);
    match.wait(doubleWreckTicks);
    expect(match.wreck(3)?.id).toBe("wrecked");
  });

  it("shows no repeat for the same target in the cooldown", () => {
    match.ram(0.05);
    match.wait(sameTargetCooldownTicks - 2);
    expect(match.ram(0.05)).toBeNull();
    expect(match.ram(0.05)?.id).toBe("slam");
  });

  it("paints a Flip and then a Double Flip over the Slam", () => {
    match.ram(0.05);
    expect(match.roll(2, 400)).toEqual([{ id: "flip", stars: 2 }]);
    expect(match.roll(2, 400)).toEqual([{ id: "doubleFlip", stars: 3 }]);
  });

  it("gives no Flip without a hit, after the window or for the self-righting", () => {
    expect(match.roll(2, 400)).toEqual([]);

    match.ram(0.05);
    match.wait(upgradeWindowTicks);
    expect(match.roll(2, 400)).toEqual([]);

    match.ram(0.05);
    match.truck(2).selfRightPhase = "righting";
    expect(match.roll(2, 400)).toEqual([]);
  });

  it("finds a Splat only when the target is thrown", () => {
    match.ram(0.05);
    expect(match.tick([wallHit(2)])).toBeNull();
    match.truck(2).vel = { x: 0, y: 0, z: 10 };
    expect(match.tick([wallHit(2)])).toEqual({ id: "splat", stars: 2 });
    expect(match.tick([wallHit(2)])).toBeNull();
  });

  it("finds a Domino when the target hits a third truck", () => {
    match.ram(0.05);
    match.truck(2).vel = { x: 0, y: 0, z: 10 };
    expect(match.tick([hit(2, 3, 50)])).toEqual({ id: "domino", stars: 2 });
  });

  it("never covers a stronger callout with a weaker one", () => {
    match.wreck(2);
    expect(match.ram(0.3, 3)).toBeNull();
  });
});
