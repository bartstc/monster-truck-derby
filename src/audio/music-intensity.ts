/** The part of `music.json` that selects the level. */
export interface IntensityTuning {
  eliminatedWeight: number;
  heatWeight: number;
  dangerWeight: number;
  /** Hits in this distance from the player make heat, in m. */
  heatRadius: number;
  /** A hit makes heat for this time. */
  heatSeconds: number;
  /** The minimum time between two hits that count. One crash can make many `hit` events. */
  heatGapSeconds: number;
  fightEnter: number;
  fightExit: number;
  chaosEnter: number;
  chaosExit: number;
  /** The intensity must stay below the exit value for this time. */
  exitSeconds: number;
  /** The minimum time between two changes. */
  holdSeconds: number;
}

/** What the match tells the music. */
export interface MusicState {
  alive: number;
  startCount: number;
  /** 0..1, the health of the player. */
  health: number;
}

/** This many hits in `heatSeconds` give the full heat. */
export const FULL_HEAT_HITS = 4;

/** 0..1. `hits` is the number of the last hits near the player. */
export const intensityOf = (
  { alive, startCount, health }: Readonly<MusicState>,
  hits: number,
  tuning: Readonly<IntensityTuning>
): number => {
  // AIDEV-NOTE: A duel starts with two trucks, so there the eliminations tell nothing.
  const eliminated =
    startCount > 2 ? Math.min(1, (startCount - alive) / (startCount - 2)) : 0;
  const heat = Math.min(1, hits / FULL_HEAT_HITS);
  const danger = health < 0.5 ? 1 - health : 0;
  return (
    tuning.eliminatedWeight * eliminated +
    tuning.heatWeight * heat +
    tuning.dangerWeight * danger
  );
};

export type Level = "calm" | "fight" | "chaos";

/**
 * Selects the level with hysteresis: it goes up immediately, and it goes down only after some calm seconds.
 * The time never decreases.
 */
export class LevelPicker {
  private level: Level = "calm";
  private changedTime = -Infinity;
  private lowSinceTime: number | null = null;

  constructor(private readonly tuning: Readonly<IntensityTuning>) {}

  reset(): void {
    this.level = "calm";
    this.changedTime = -Infinity;
    this.lowSinceTime = null;
  }

  update(intensity: number, time: number): Level {
    const { fightEnter, fightExit, chaosEnter, chaosExit } = this.tuning;
    const { exitSeconds, holdSeconds } = this.tuning;
    const { level } = this;
    const exit = level === "chaos" ? chaosExit : fightExit;
    if (level === "calm" || intensity >= exit) this.lowSinceTime = null;
    else this.lowSinceTime ??= time;
    if (time - this.changedTime < holdSeconds) return level;

    if (level !== "chaos" && intensity >= chaosEnter) {
      this.change("chaos", time);
    } else if (level === "calm" && intensity >= fightEnter) {
      this.change("fight", time);
    } else if (
      this.lowSinceTime !== null &&
      time - this.lowSinceTime >= exitSeconds
    ) {
      this.change(level === "chaos" ? "fight" : "calm", time);
    }
    return this.level;
  }

  private change(level: Level, time: number): void {
    this.level = level;
    this.changedTime = time;
    this.lowSinceTime = null;
  }
}
