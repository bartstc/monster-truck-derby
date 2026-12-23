import { describe, expect, it } from "vitest";

import junkyard from "@/data/arenas/junkyard.json";
import parking from "@/data/arenas/parking.json";
import stadium from "@/data/arenas/stadium.json";
import obstacles from "@/data/obstacles.json";
import { moverPose, moverTuning } from "@/sim/obstacles/movers";
import { createDrive, createMatch, hold, seconds } from "@/test-lib/run-sim";

const pose = { x: 0, z: 0, yawRad: 0 };

describe("movers", () => {
  it("a bumper throws a truck back without damage", async () => {
    const sim = await createDrive(
      {},
      { movers: [{ look: "bumper", x: 0, z: 20, yawRad: 0 }] }
    );
    const truck = hold(
      sim,
      seconds(5),
      { throttle: 1 },
      ({ vel }) => vel.z < -5
    );

    expect(truck.vel.z).toBeLessThan(-5);
    expect(truck.hp).toBe(truck.maxHp);
    sim.dispose();
  });

  it("a shuttle pushes a truck that stands in its lane, and damages it one time per contact", async () => {
    const sim = await createDrive(
      { x: 15 },
      {
        movers: [
          { look: "shuttle", x: 0, z: 0, yawRad: Math.PI / 2, travel: 30 },
        ],
      }
    );
    let hits = 0;
    for (let i = 0; i < seconds(4); i++) {
      hold(sim, 1);
      hits += sim.events.filter((e) => e.t === "wallHit" && e.dmg > 0).length;
    }
    const { pos, hp, maxHp } = sim.curr.trucks[0];

    expect(pos.x).toBeGreaterThan(18);
    expect(hits).toBeGreaterThan(0);
    expect(1 - hp / maxHp).toBeCloseTo(
      hits * obstacles.movers.shuttle.damageShare,
      5
    );
    sim.dispose();
  });

  it("does not touch a truck above its height", async () => {
    const sim = await createDrive(
      { y: moverTuning("sweeper").height + 8 },
      { movers: [{ look: "sweeper", x: 0, z: 0, yawRad: 0 }] }
    );
    const truck = hold(sim, 5);

    expect(Math.hypot(truck.vel.x, truck.vel.z)).toBeLessThan(0.1);
    sim.dispose();
  });

  it("keeps a truck in the arena when the ball presses it against a wall", async () => {
    const sim = await createMatch([{ x: 37 }], {
      halfSize: 40,
      movers: [
        {
          look: "wreckingBall",
          x: 33,
          z: 0,
          yawRad: Math.PI / 2,
          travel: 7,
        },
      ],
    });
    for (let i = 0; i < seconds(15); i++) {
      const { pos } = hold(sim, 1, { throttle: 1, steer: 1 });
      expect(Math.abs(pos.x)).toBeLessThan(41);
      expect(pos.y).toBeLessThan(8);
    }
    sim.dispose();
  });

  it.each(Object.entries({ junkyard, parking, stadium }))(
    "no mover of the %s starts on a spawn point",
    (_, { movers, spawns }) => {
      for (const mover of movers) {
        const { radius, halfLength } = moverTuning(mover.look);
        moverPose(mover, 0, pose);
        for (const { x, z } of spawns) {
          const distance = Math.hypot(x - pose.x, z - pose.z);
          expect(distance).toBeGreaterThan(radius + halfLength + 3);
        }
      }
    }
  );
});
