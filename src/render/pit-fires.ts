import { type InstancedMesh, Vector3 } from "three";

import { type RoundArena, roundFloorHeight } from "@/lib/round-arena";
import { type ArenaData, type PitData } from "@/sim/arena";

import { WreckFire } from "./wreck-fire";

/** The `pitFire` values in `src/data/render.json`. */
export interface PitFireTuning {
  /** For each pit. */
  flamesPerSecond: number;
  lifeSeconds: number;
  /** In m/s. */
  riseSpeed: number;
  /** The size of the largest block in meters. */
  blockSize: number;
}

/** After a pause or a slow frame, the fire does not send all the missed flames at once. In seconds. */
const MAX_GAP = 0.1;
/** Most flames are outside this share of the radius, so that a truck in the center stays visible. */
const THIN_SHARE = 0.55;

/** The low flames of the fire pits. One draw call. */
export class PitFires {
  readonly object: InstancedMesh;
  private readonly fire: WreckFire;
  private readonly pits: readonly PitData[];
  private readonly round: RoundArena | undefined;
  private emittedAt = 0;
  private readonly point = new Vector3();
  private readonly velocity = new Vector3();

  constructor(
    { pits = [], round }: ArenaData,
    colors: readonly string[],
    private readonly tuning: PitFireTuning
  ) {
    this.pits = pits;
    this.round = round;
    this.fire = new WreckFire(colors, {
      blastCount: 0,
      blastSpeed: 0,
      blastLifeSeconds: 1,
      flameIntervalSeconds: 1,
      flameLifeSeconds: tuning.lifeSeconds,
      flameRiseSpeed: tuning.riseSpeed,
      blockSize: tuning.blockSize,
    });
    this.object = this.fire.object;
  }

  /** Call it one time for each frame. */
  update(seconds: number): void {
    if (this.pits.length === 0) return;
    const interval = 1 / this.tuning.flamesPerSecond;
    if (seconds < this.emittedAt) this.emittedAt = seconds;
    this.emittedAt = Math.max(this.emittedAt, seconds - MAX_GAP);
    while (this.emittedAt + interval <= seconds) {
      this.emittedAt += interval;
      for (const pit of this.pits) this.emit(pit, this.emittedAt);
    }
    this.fire.update(seconds);
  }

  clear(): void {
    this.fire.clear();
    this.emittedAt = 0;
  }

  dispose(): void {
    this.fire.dispose();
  }

  // AIDEV-NOTE: `Math.random` is permitted here. The flames are only visual.
  private emit({ x, z, radius }: PitData, seconds: number): void {
    const { lifeSeconds, riseSpeed, blockSize } = this.tuning;
    const angle = Math.random() * Math.PI * 2;
    const thin = Math.random() < 0.2 ? 0 : THIN_SHARE;
    const share = thin + (0.92 - thin) * Math.random();
    const { point, velocity, round } = this;
    point.x = x + Math.cos(angle) * radius * share;
    point.z = z + Math.sin(angle) * radius * share;
    point.y =
      (round ? roundFloorHeight(round, Math.hypot(point.x, point.z)) : 0) + 0.1;
    velocity.set(0, riseSpeed * (0.6 + Math.random() * 0.4), 0);
    const size = blockSize * (0.5 + Math.random() * 0.5);
    this.fire.spawn(point, velocity, lifeSeconds, size, false, seconds);
  }
}
