import { Group, Vector3 } from "three";

import { poisonOwnerOf } from "@/sim/powers/update-powers";
import {
  type PowerId,
  type TrailState,
  type TruckState,
  type Vec3,
} from "@/sim/types";

import { type Ramps } from "./paint-map";
import { type TruckView } from "./truck-view";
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
  /** The acid of a Venom Strike punch and the blood of a Dracula bite. Larger drops than `acid`, so that the splash shows. */
  splash: ParticleTuning;
  /** Frost: large slow vapor that creeps along the floor, and a low cold wave at the start. */
  vapor: ParticleTuning;
  /** Cyberpunk: cyan data that streams from the server slats, and glitch pixels that jump off after the pulse. */
  glitch: ParticleTuning;
  /** Mammoth: hot puffs from the side pipes. */
  heat: ParticleTuning;
  /** Mammoth: a low ring of dust that goes out from the target at the push. */
  dust: ParticleTuning;
}

/** The first ids of the trail emitters, so that they do not share a timer with a truck. */
const TRAIL_ID = 1000;
const FROZEN_ID = 500;
/** The bubbles of a poisoned truck. */
const POISON_ID = 1500;
/** The second and third emitters of a loaded truck. */
const JET_ID = 2000;
const SMOKE_ID = 2500;
/** Model points, in meters before the scale. Cyberpunk server slats, Dracula fangs, Toxic barrel lid, Frost fin top,
 * Mammoth pipe ends and rear wheels. */
const SLATS = [0.31, 0.77, -1.64] as const;
const FANG = [0.56, -0.17, 2.88] as const;
const LID = [0, 1.32, -1.55] as const;
const FIN = [0, 2.0, -1.9] as const;
const PIPE = [1.24, -0.23, -0.76] as const;
const WHEEL = [1.1, -0.9, -1.5] as const;
/** Toxic: the acid jets come in bursts. The share of each burst cycle with jets. */
/** Mammoth: the time between two dust kicks. The dust tuning has a long interval for the push ring. */
const KICK_SECONDS = 0.1;
const JET_CYCLE_SECONDS = 0.9;
const JET_ON_SHARE = 0.4;
/** The share of the trail segments that emit in one frame. */
const TRAIL_SHARE = 0.5;
/** The half size of the area around a truck where a block starts, in m. */
const SPREAD_X = 1.2;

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
  private readonly glitch: WreckFire;
  private readonly heat: WreckFire;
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
    this.glitch = new WreckFire(
      [ramps.cyan[2], ramps.cyan[1], ramps.acid[1]],
      fireTuning(tuning.glitch)
    );
    this.heat = new WreckFire(
      [ramps.hazard[1], ramps.hazard[0], ramps.ink[0]],
      fireTuning(tuning.heat),
      false
    );
    this.object.add(
      this.glitch.object,
      this.heat.object,
      this.blood.object,
      this.acid.object,
      this.vapor.object,
      this.dust.object
    );
  }

  /** Call it for each truck in each frame. The view gives the drawn position and the model points. */
  updateTruck(
    view: Readonly<TruckView>,
    truck: Readonly<TruckState>,
    seconds: number
  ): void {
    if (truck.hp === 0) return;
    const position = view.object.position;
    if (truck.frozenTicks > 0)
      this.creep(FROZEN_ID + truck.id, position, seconds);
    if (poisonOwnerOf(truck) > 0)
      this.bubble(POISON_ID + truck.id, position, SPREAD_X, seconds);
    if (truck.powerTicks === 0) return;
    if (truck.type === "default") this.stream(truck.id, view, seconds);
    if (truck.type === "dracula") this.drip(truck.id, view, seconds);
    if (truck.type === "toxic") {
      this.bubble(truck.id, position, SPREAD_X, seconds);
      this.jet(JET_ID + truck.id, view, seconds);
    }
    if (truck.type === "frost") {
      this.creep(truck.id, position, seconds);
      this.shard(JET_ID + truck.id, view, seconds);
      this.frostSmoke(SMOKE_ID + truck.id, view, seconds);
    }
    if (truck.type === "mammoth") {
      this.puff(truck.id, view, seconds);
      this.kick(SMOKE_ID + truck.id, view, seconds);
    }
  }

  /** Vapor on some frost trail segments in each frame. */
  updateTrails(trails: readonly TrailState[], seconds: number): void {
    for (let i = 0; i < trails.length; i++) {
      const trail = trails[i];
      if (trail.ticks === 0 || Math.random() > TRAIL_SHARE) continue;
      this.point.set(trail.x, 0, trail.z);
      this.creep(TRAIL_ID + i, this.point, seconds);
    }
  }

  /** Blood jumps up from the target of a Dracula bite and falls. */
  bite(pos: Readonly<Vec3>, seconds: number): void {
    const { splash } = this.tuning;
    this.ring(this.blood, splash, pos, 0.8, 4, true, seconds);
    this.ring(this.blood, splash, pos, 0.2, 0.3, true, seconds);
  }

  /** A low ring at the release or the start of a power. A Venom Strike punch (a radius above 0) splashes acid. */
  release(
    power: PowerId,
    pos: Readonly<Vec3>,
    radius: number,
    seconds: number
  ): void {
    if (power === "toxic" && radius > 0) {
      // Drops jump up and fall, and a fast wave of acid runs out on the floor.
      const { splash } = this.tuning;
      this.ring(this.acid, splash, pos, 0.8, 4, true, seconds);
      this.ring(this.acid, splash, pos, 0.2, 0.3, true, seconds);
      return;
    }
    if (power === "emp")
      this.ring(this.glitch, this.tuning.glitch, pos, 1.2, 3, true, seconds);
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
    this.glitch.update(seconds);
    this.heat.update(seconds);
  }

  clear(): void {
    this.nextAt.clear();
    this.blood.clear();
    this.acid.clear();
    this.vapor.clear();
    this.dust.clear();
    this.glitch.clear();
    this.heat.clear();
  }

  dispose(): void {
    this.blood.dispose();
    this.acid.dispose();
    this.vapor.dispose();
    this.dust.dispose();
    this.glitch.dispose();
    this.heat.dispose();
  }

  /** True when the emitter `id` may add a block now. */
  private ready(id: number, interval: number, seconds: number): boolean {
    if (seconds < (this.nextAt.get(id) ?? 0)) return false;
    this.nextAt.set(id, seconds + interval);
    return true;
  }

  /** A random side of the truck: 1 or -1. */
  private side(): number {
    return Math.random() < 0.5 ? 1 : -1;
  }

  /** A drop of blood from the tip of a fang that falls straight down. */
  private drip(id: number, view: Readonly<TruckView>, seconds: number): void {
    const t = this.tuning.blood;
    if (!this.ready(id, t.intervalSeconds, seconds)) return;
    view.toWorld(FANG[0] * this.side(), FANG[1], FANG[2], this.point);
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

  /** Cyberpunk: cyan data that streams back from the server slats while the EMP charges. */
  private stream(id: number, view: Readonly<TruckView>, seconds: number): void {
    const t = this.tuning.glitch;
    if (!this.ready(id, t.intervalSeconds, seconds)) return;
    view.toWorld(
      SLATS[0] + (Math.random() * 2 - 1) * 0.15,
      SLATS[1] + (Math.random() * 2 - 1) * 0.3,
      SLATS[2],
      this.point
    );
    view.toWorldDirection(0, 0.3, -t.speed, this.velocity);
    this.glitch.spawn(
      this.point,
      this.velocity,
      t.lifeSeconds,
      t.blockSize,
      false,
      seconds
    );
  }

  /** Toxic: acid that shoots up from the barrel lid in bursts and falls around the truck. */
  private jet(id: number, view: Readonly<TruckView>, seconds: number): void {
    if ((seconds / JET_CYCLE_SECONDS) % 1 > JET_ON_SHARE) return;
    const t = this.tuning.splash;
    if (!this.ready(id, t.intervalSeconds, seconds)) return;
    view.toWorld(LID[0], LID[1], LID[2], this.point);
    const angle = Math.random() * Math.PI * 2;
    const out = t.speed * 0.4 * Math.random();
    this.velocity.set(
      Math.cos(angle) * out,
      t.speed * 2,
      Math.sin(angle) * out
    );
    this.acid.spawn(
      this.point,
      this.velocity,
      t.lifeSeconds,
      t.blockSize * 0.6,
      true,
      seconds
    );
  }

  /** Frost: an ice shard that breaks off the fin, falls and shatters. */
  private shard(id: number, view: Readonly<TruckView>, seconds: number): void {
    const t = this.tuning.vapor;
    if (!this.ready(id, t.intervalSeconds * 2, seconds)) return;
    view.toWorld(
      FIN[0],
      FIN[1] - Math.random() * 0.6,
      FIN[2] + Math.random() * 0.8,
      this.point
    );
    this.velocity.set(
      (Math.random() * 2 - 1) * 1.5,
      1,
      (Math.random() * 2 - 1) * 1.5
    );
    this.vapor.spawn(
      this.point,
      this.velocity,
      t.lifeSeconds * 0.5,
      t.blockSize * 0.3,
      true,
      seconds
    );
  }

  /** Frost: white frost smoke from the exhaust. */
  private frostSmoke(
    id: number,
    view: Readonly<TruckView>,
    seconds: number
  ): void {
    const t = this.tuning.vapor;
    if (!this.ready(id, t.intervalSeconds, seconds)) return;
    const { exhaust } = view;
    view.toWorld(exhaust.x, exhaust.y, exhaust.z, this.point);
    view.toWorldDirection(0, 0.6, -t.speed * 2, this.velocity);
    this.vapor.spawn(
      this.point,
      this.velocity,
      t.lifeSeconds,
      t.blockSize * 0.6,
      false,
      seconds
    );
  }

  /** Mammoth: a hot puff from the rear end of a side pipe. */
  private puff(id: number, view: Readonly<TruckView>, seconds: number): void {
    const t = this.tuning.heat;
    if (!this.ready(id, t.intervalSeconds, seconds)) return;
    view.toWorld(PIPE[0] * this.side(), PIPE[1], PIPE[2], this.point);
    view.toWorldDirection(0, t.speed * 0.5, -t.speed, this.velocity);
    this.heat.spawn(
      this.point,
      this.velocity,
      t.lifeSeconds,
      t.blockSize,
      false,
      seconds
    );
  }

  /** Mammoth: dust that the rear wheels kick up and back. */
  private kick(id: number, view: Readonly<TruckView>, seconds: number): void {
    const t = this.tuning.dust;
    if (!this.ready(id, KICK_SECONDS, seconds)) return;
    view.toWorld(WHEEL[0] * this.side(), WHEEL[1], WHEEL[2], this.point);
    view.toWorldDirection(
      (Math.random() * 2 - 1) * 0.5,
      t.speed * 0.3,
      -t.speed,
      this.velocity
    );
    this.dust.spawn(
      this.point,
      this.velocity,
      t.lifeSeconds,
      t.blockSize,
      false,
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
