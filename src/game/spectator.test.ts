import { beforeEach, describe, expect, it } from "vitest";

import { type SimEvent } from "@/sim/types";

import { Spectator } from "./spectator";

const PLAYER = 1;
const DELAY = 10;

describe("Spectator", () => {
  let spectator: Spectator;
  let trucks: { id: number; hp: number }[];
  let tick: number;

  beforeEach(() => {
    spectator = new Spectator(PLAYER, DELAY);
    trucks = [1, 2, 3, 4].map((id) => ({ id, hp: 100 }));
    tick = 100;
  });

  const step = (steer = 0, events: SimEvent[] = []) =>
    spectator.update(trucks, events, steer, tick++);

  const eliminate = (e: number, by?: number, steer = 0) => {
    trucks[e - 1].hp = 0;
    step(steer, [{ t: "eliminated", e, by }]);
  };

  const wait = () => {
    for (let i = 0; i < DELAY; i++) step();
  };

  it("stays on the player while the player has HP", () => {
    step(1);
    wait();

    expect(spectator.watchedId).toBe(PLAYER);
  });

  it("shows the attacker after the delay", () => {
    eliminate(PLAYER, 3);
    for (let i = 1; i < DELAY; i++) step();
    expect(spectator.watchedId).toBe(PLAYER);

    expect(step()).toBe(true);
    expect(spectator.watchedId).toBe(3);
  });

  it.each([
    ["there is no attacker", undefined],
    ["the attacker is a wreck", 4],
  ])("shows the next living truck if %s", (_, by) => {
    trucks[3].hp = 0;
    eliminate(PLAYER, by);
    wait();

    expect(spectator.watchedId).toBe(2);
  });

  it("switches in both directions, wraps and skips the wrecks", () => {
    trucks[2].hp = 0;
    eliminate(PLAYER, 2);
    wait();

    const seen = [1, 0, 1, -1].map((steer) => {
      step(steer);
      return spectator.watchedId;
    });

    expect(seen).toEqual([4, 4, 2, 4]);
  });

  it("switches one time for each press, and a press ends the delay", () => {
    eliminate(PLAYER, 4);
    step(1);
    expect(spectator.watchedId).toBe(2);

    for (let i = 0; i < DELAY * 2; i++) step(1);
    expect(spectator.watchedId).toBe(2);
  });

  it("does not count a key that is held at the elimination", () => {
    step(1);
    eliminate(PLAYER, 4, 1);
    step(1);

    expect(spectator.watchedId).toBe(PLAYER);
  });

  it("leaves a watched truck that is destroyed", () => {
    eliminate(PLAYER, 3);
    wait();
    eliminate(3, 4);
    expect(spectator.watchedId).toBe(3);
    wait();

    expect(spectator.watchedId).toBe(4);
  });

  it("stays if no truck has HP", () => {
    for (const truck of trucks) truck.hp = 0;
    eliminate(PLAYER, 2);
    wait();
    step(1);

    expect(spectator.watchedId).toBe(PLAYER);
  });
});
