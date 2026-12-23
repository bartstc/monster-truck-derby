import { describe, expect, it } from "vitest";

import musicData from "@/data/music.json";

import { intensityOf, LevelPicker } from "./music-intensity";

const tuning = musicData.intensity;

describe("intensityOf", () => {
  it("is 0 at the start of a match", () => {
    const state = { alive: 8, startCount: 8, health: 1 };

    expect(intensityOf(state, 0, tuning)).toBe(0);
  });

  it("is 0 at the start of a duel", () => {
    const state = { alive: 2, startCount: 2, health: 1 };

    expect(intensityOf(state, 0, tuning)).toBe(0);
  });

  it("increases with the eliminations, the hits and the danger", () => {
    const state = { alive: 2, startCount: 8, health: 1 };

    expect(intensityOf(state, 0, tuning)).toBeCloseTo(0.5);
    expect(intensityOf(state, 9, tuning)).toBeCloseTo(0.8);
    expect(intensityOf({ ...state, health: 0.25 }, 9, tuning)).toBeCloseTo(
      0.95
    );
  });
});

describe("LevelPicker", () => {
  it("goes up immediately", () => {
    const picker = new LevelPicker(tuning);

    expect(picker.update(0.1, 0)).toBe("calm");
    expect(picker.update(0.4, 1)).toBe("fight");
  });

  it("waits between two changes", () => {
    const picker = new LevelPicker(tuning);
    picker.update(0.4, 1);

    expect(picker.update(0.9, 3)).toBe("fight");
    expect(picker.update(0.9, 4)).toBe("chaos");
  });

  it("goes down one level only after the calm seconds", () => {
    const picker = new LevelPicker(tuning);
    picker.update(0.9, 0);
    picker.update(0.1, 4);

    expect(picker.update(0.1, 15)).toBe("chaos");
    expect(picker.update(0.1, 16)).toBe("fight");
    expect(picker.update(0.1, 17)).toBe("fight");
  });

  it("starts the calm seconds again after an intense moment", () => {
    const picker = new LevelPicker(tuning);
    picker.update(0.4, 0);
    picker.update(0.1, 4);
    picker.update(0.3, 8);
    picker.update(0.1, 9);

    expect(picker.update(0.1, 16)).toBe("fight");
    expect(picker.update(0.1, 21)).toBe("calm");
  });
});
