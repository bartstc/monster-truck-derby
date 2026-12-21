import { Group, Vector3 } from "three";

import {
  type PowerId,
  type TrailState,
  type TruckState,
  type Vec3,
} from "@/sim/types";

import { type Ramps } from "./paint-map";
import { WreckFire, type WreckFireTuning } from "./wreck-fire";

/** One kind of power particle. Speeds in m/s, sizes in m. */
export interface ParticleTuning {
  /** The time between two blocks of one truck. */
  intervalSeconds: number;
  lifeSeconds: number;
  blockSize: number;
  speed: number;
  /** The blocks of the ring at the release or the start. */
  releaseCount: number;
}

export interface PowerParticlesTuning {
  /** Dracula: drops that fall straight down from the body, and a flat splatter on the floor at the heal. */
  blood: ParticleTuning;
  /** Toxic: small bubbles that rise from the floor and pop, and a low gas wave at the start. */
  acid: ParticleTuning;
  /** Frost: large slow vapor that creeps along the floor, and a low cold wave at the start. */
  vapor: ParticleTuning;
  /** Mammoth: a low ring of dust that goes out from the target at the push. */
  dust: ParticleTuning;
}

/** The first ids of the trail emitters, so that they do not share a timer with a truck. */
const TRAIL_ID = 1000;
const FROZEN_ID = 500;
/** The share of the trail segments that emit in one frame. */
const TRAIL_SHARE = 0.5;
/** The half size of the area around a truck where a block starts, in m. */
const SPREAD_X = 1.2;
const SPREAD_Z = 2.2;

const fireTuning = ({
  lifeSeconds,
  blockSize,
}: ParticleTuning): WreckFireTuning => ({
  blastCount: 0,
  blastSpeed: 0,
  blastLifeSeconds: lifeSeconds,
  flameIntervalSeconds: 1,
  flameLifeSeconds: lifeSeconds,
  flameRiseSpeed: 0,
  blockSize,
});

/**
 * Particles of the powers. Each kind has its own movement: blood falls, acid bubbles rise and pop, vapor creeps along
 * the floor. Three draw calls.
 * AIDEV-NOTE: Visual randomness only, so `Math.random` is correct here.
 */
export class PowerParticles {
  readonly object = new Group();
  private readonly blood: WreckFire;
  private readonly acid: WreckFire;
  private readonly vapor: WreckFire;
  private readonly dust: WreckFire;
  private readonly nextAt = new Map<number, number>();
  private readonly point = new Vector3();
  private readonly velocity = new Vector3();

  constructor(
    ramps: Ramps,
    private readonly tuning: PowerParticlesTuning
  ) {
    // Blood and vapor have no glow, so that they do not look like neon.
    this.blood = new WreckFire(
      [ramps.blood[1], ramps.blood[0], ramps.ink[0]],
      fireTuning(tuning.blood),
      false
    );
    this.acid = new WreckFire(
      [ramps.toxic[2], ramps.toxic[1], ramps.hazard[1]],
      fireTuning(tuning.acid)
    );
    this.vapor = new WreckFire(
      [ramps.chrome[1], ramps.cyan[2], ramps.blue[2]],
      fireTuning(tuning.vapor),
      false
    );
    this.dust = new WreckFire(
      [ramps.brown[3], ramps.brown[2], ramps.brown[1]],
      fireTuning(tuning.dust),
      false
    );
    this.object.add(
      this.blood.object,
      this.acid.object,
      this.vapor.object,
      this.dust.object
    );
  }

  /** Call it for each truck in each frame. `position` is the drawn position. */
  updateTruck(
    position: Readonly<Vector3>,
    truck: Readonly<TruckState>,
    seconds: number
  ): void {
    if (truck.hp === 0) return;
    if (truck.frozenTicks > 0)
      this.creep(FROZEN_ID + truck.id, position, seconds);
    if (truck.powerTicks === 0) return;
    if (truck.type === "dracula") this.drip(truck.id, position, seconds);
    if (truck.type === "toxic")
      this.bubble(truck.id, position, SPREAD_X, seconds);
    if (truck.type === "frost") this.creep(truck.id, position, seconds);
  }

  /** Bubbles and vapor on some trail segments in each frame. */
  updateTrails(trails: readonly TrailState[], seconds: number): void {
    for (let i = 0; i < trails.length; i++) {
      const trail = trails[i];
      if (trail.ticks === 0 || Math.random() > TRAIL_SHARE) continue;
      this.point.set(trail.x, 0, trail.z);
      if (trail.power === "toxic") {
        this.bubble(TRAIL_ID + i, this.point, 0.8, seconds);
      } else this.creep(TRAIL_ID + i, this.point, seconds);
    }
  }

  /** A low ring at the release or the start of a power. */
  release(power: PowerId, pos: Readonly<Vec3>, seconds: number): void {
    if (power === "stampede")
      this.ring(this.dust, this.tuning.dust, pos, 0.3, 1.2, true, seconds);
    if (power === "drain")
      this.ring(this.blood, this.tuning.blood, pos, 0.4, 2, true, seconds);
    if (power === "toxic")
      this.ring(this.acid, this.tuning.acid, pos, 0.2, 0.5, false, seconds);
    if (power === "cryo")
      this.ring(this.vapor, this.tuning.vapor, pos, 0.3, 0.2, false, seconds);
  }

  update(seconds: number): void {
    this.blood.update(seconds);
    this.acid.update(seconds);
    this.vapor.update(seconds);
    this.dust.update(seconds);
  }

  clear(): void {
    this.nextAt.clear();
    this.blood.clear();
    this.acid.clear();
    this.vapor.clear();
    this.dust.clear();
  }

  dispose(): void {
    this.blood.dispose();
    this.acid.dispose();
    this.vapor.dispose();
    this.dust.dispose();
  }

  /** True when the emitter `id` may add a block now. */
  private ready(id: number, interval: number, seconds: number): boolean {
    if (seconds < (this.nextAt.get(id) ?? 0)) return false;
    this.nextAt.set(id, seconds + interval);
    return true;
  }

  /** A drop from the lower body that falls straight down. */
  private drip(id: number, pos: Readonly<Vector3>, seconds: number): void {
    const t = this.tuning.blood;
    if (!this.ready(id, t.intervalSeconds, seconds)) return;
    this.point.set(
      pos.x + (Math.random() * 2 - 1) * SPREAD_X,
      pos.y + 0.3,
      pos.z + (Math.random() * 2 - 1) * SPREAD_Z
    );
    this.velocity.set(0, -t.speed * 0.2, 0);
    this.blood.spawn(
      this.point,
      this.velocity,
      t.lifeSeconds,
      t.blockSize,
      true,
      seconds
    );
  }

  /** A small bubble from the floor that rises a little and pops. */
  private bubble(
    id: number,
    pos: Readonly<Vector3>,
    spread: number,
    seconds: number
  ): void {
    const t = this.tuning.acid;
    if (!this.ready(id, t.intervalSeconds, seconds)) return;
    this.point.set(
      pos.x + (Math.random() * 2 - 1) * spread * 1.5,
      0.1,
      pos.z + (Math.random() * 2 - 1) * spread * 2
    );
    this.velocity.set(0, t.speed * (0.5 + Math.random() * 0.5), 0);
    const size = t.blockSize * (0.5 + Math.random() * 0.5);
    this.acid.spawn(
      this.point,
      this.velocity,
      t.lifeSeconds,
      size,
      false,
      seconds
    );
  }

  /** A large slow cloud that creeps out along the floor. */
  private creep(id: number, pos: Readonly<Vector3>, seconds: number): void {
    const t = this.tuning.vapor;
    if (!this.ready(id, t.intervalSeconds, seconds)) return;
    const angle = Math.random() * Math.PI * 2;
    this.point.set(pos.x + Math.cos(angle), 0.2, pos.z + Math.sin(angle));
    this.velocity.set(
      Math.cos(angle) * t.speed,
      0.15,
      Math.sin(angle) * t.speed
    );
    const size = t.blockSize * (0.6 + Math.random() * 0.4);
    this.vapor.spawn(
      this.point,
      this.velocity,
      t.lifeSeconds,
      size,
      false,
      seconds
    );
  }

  /** Blocks that go out flat from `pos` in all directions. */
  private ring(
    fire: WreckFire,
    t: ParticleTuning,
    pos: Readonly<Vec3>,
    y: number,
    up: number,
    heavy: boolean,
    seconds: number
  ): void {
    for (let i = 0; i < t.releaseCount; i++) {
      const angle = (i / t.releaseCount) * Math.PI * 2;
      const speed = t.speed * 2 * (0.7 + Math.random() * 0.3);
      this.point.set(pos.x, y, pos.z);
      this.velocity.set(Math.cos(angle) * speed, up, Math.sin(angle) * speed);
      fire.spawn(
        this.point,
        this.velocity,
        t.lifeSeconds,
        t.blockSize,
        heavy,
        seconds
      );
    }
  }
}
