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
  /** Hades: sparks from the spout in Ignite and from a new fire, and embers that rise from a burning truck. */
  fire: ParticleTuning;
  /** Hades: lava that shoots up from the ladle in Ignite. `releaseCount` is the first eruption. */
  lava: ParticleTuning;
  /** Mammoth: a low ring of dust that goes out from the target at the push. */
  dust: ParticleTuning;
  /** Mammoth: a low ring of dust from each wheel at a stomp. `releaseCount` is for one wheel. */
  stomp: ParticleTuning;
  /** Mammoth: dirt chunks that fly in the direction of the thrown target. */
  dirt: ParticleTuning;
  /** Mammoth: steam from the front at the start and at a miss. `releaseCount` is for one burst. */
  steam: ParticleTuning;
}

/** The first ids of the trail emitters, so that they do not share a timer with a truck. */
const TRAIL_ID = 1000;
const FROZEN_ID = 500;
/** The bubbles of a poisoned truck. */
const POISON_ID = 1500;
/** The second and third emitters of a loaded truck. */
const JET_ID = 2000;
const SMOKE_ID = 2500;
/** The embers of a burning truck. */
const FIRE_ID = 3000;
/** The size of the puff at the end of a fire, in m. */
const PUFF_SIZE = 0.6;
/** Model points, in meters before the scale. Cyberpunk server slats, Dracula fangs, Toxic barrel lid, Frost fin top
 * and mouth, Mammoth pipe ends, wheels (x and z) and nostrils, Hades spout and molten metal. */
const SLATS = [0.31, 0.77, -1.64] as const;
const FANG = [0.56, -0.17, 2.88] as const;
const LID = [0, 1.32, -1.55] as const;
const FIN = [0, 2.0, -1.9] as const;
const MOUTH = [0.7, 0.2, 2.9] as const;
const PIPE = [1.24, -0.23, -0.76] as const;
const WHEEL = [1.4, 1.7] as const;
const NOSTRIL = [0.4, 0.1, 2.8] as const;
const SPOUT = [0, 0.95, -2.6] as const;
const LADLE = [0, 1.25, -1.6] as const;
/** Hades: the lava comes in bursts. Between the bursts it only boils, with this share of the speed. */
const LAVA_CYCLE_SECONDS = 0.8;
const LAVA_BURST_SHARE = 0.45;
const LAVA_BOIL_SPEED = 0.45;
/** The share of the truck speed that the lava keeps, so that the column stays above a fast truck. */
const LAVA_CARRY = 0.85;
/** Toxic: the acid jets come in bursts. The share of each burst cycle with jets. */
/** Mammoth: the dust of a stomp starts at this distance from the wheel center, out of the tire. In m. */
const STOMP_RADIUS = 0.7;
/** Mammoth: the dirt chunks fly in this angle on each side of the direction, in rad. */
const DIRT_SPREAD = 0.7;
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
  private readonly fire: WreckFire;
  private readonly steam: WreckFire;
  /** The trucks that burned in the last frame. */
  private readonly burning = new Set<number>();
  /** The Hades trucks that erupted in the last frame. */
  private readonly erupting = new Set<number>();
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
    this.fire = new WreckFire(
      [ramps.volt[1], ramps.hazard[1], ramps.hazard[0]],
      fireTuning(tuning.fire)
    );
    this.steam = new WreckFire(
      [ramps.chrome[1], ramps.chrome[1], ramps.chrome[0]],
      fireTuning(tuning.steam),
      false
    );
    this.object.add(
      this.steam.object,
      this.fire.object,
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
    if (truck.hp === 0) {
      this.burning.delete(truck.id);
      this.erupting.delete(truck.id);
      return;
    }
    const position = view.object.position;
    if (truck.fireTicks > 0) {
      this.burning.add(truck.id);
      this.ember(FIRE_ID + truck.id, view, seconds);
    } else if (this.burning.delete(truck.id)) this.fireEnd(view, seconds);
    if (truck.frozenTicks > 0)
      this.creep(FROZEN_ID + truck.id, position, seconds);
    if (poisonOwnerOf(truck) > 0)
      this.bubble(POISON_ID + truck.id, position, SPREAD_X, seconds);
    if (view.erupting) this.erupt(truck, view, seconds);
    else this.erupting.delete(truck.id);
    if (view.mammoth) {
      const { started, stomped, missed } = view.mammoth;
      if (started) {
        this.burst(view, NOSTRIL[0], seconds);
        this.burst(view, -NOSTRIL[0], seconds);
      }
      if (stomped) this.stomp(view, seconds);
      if (missed) this.burst(view, 0, seconds);
    }
    if (truck.powerTicks === 0) return;
    if (truck.type === "default") this.stream(truck.id, view, seconds);
    if (truck.type === "hades") this.pour(truck.id, view, seconds);
    if (truck.type === "dracula") this.drip(truck.id, view, seconds);
    if (truck.type === "toxic") {
      this.bubble(truck.id, position, SPREAD_X, seconds);
      this.jet(JET_ID + truck.id, view, seconds);
    }
    if (truck.type === "frost") {
      this.creep(truck.id, position, seconds);
      this.shard(JET_ID + truck.id, view, seconds);
      this.mouthMist(SMOKE_ID + truck.id, view, seconds);
    }
    if (truck.type === "mammoth") this.puff(truck.id, view, seconds);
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
    if (power === "ignite")
      this.ring(this.fire, this.tuning.fire, pos, 0.8, 3, true, seconds);
    if (power === "stampede") this.pushRing(pos, radius, seconds);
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
    this.fire.update(seconds);
    this.steam.update(seconds);
  }

  clear(): void {
    this.nextAt.clear();
    this.blood.clear();
    this.acid.clear();
    this.vapor.clear();
    this.dust.clear();
    this.glitch.clear();
    this.heat.clear();
    this.fire.clear();
    this.steam.clear();
    this.burning.clear();
    this.erupting.clear();
  }

  dispose(): void {
    this.blood.dispose();
    this.acid.dispose();
    this.vapor.dispose();
    this.dust.dispose();
    this.glitch.dispose();
    this.heat.dispose();
    this.fire.dispose();
    this.steam.dispose();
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

  /** Frost: cold mist that comes out of the mouth and falls to the floor. */
  private mouthMist(
    id: number,
    view: Readonly<TruckView>,
    seconds: number
  ): void {
    const t = this.tuning.vapor;
    if (!this.ready(id, t.intervalSeconds, seconds)) return;
    const side = Math.random() * 2 - 1;
    view.toWorld(side * MOUTH[0], MOUTH[1], MOUTH[2], this.point);
    view.toWorldDirection(side, -0.4, t.speed * 2, this.velocity);
    this.vapor.spawn(
      this.point,
      this.velocity,
      t.lifeSeconds,
      t.blockSize * 0.6,
      false,
      seconds
    );
  }

  /** Hades: a spark that falls from the spout. */
  private pour(id: number, view: Readonly<TruckView>, seconds: number): void {
    const t = this.tuning.fire;
    if (!this.ready(id, t.intervalSeconds, seconds)) return;
    view.toWorld(SPOUT[0], SPOUT[1], SPOUT[2], this.point);
    view.toWorldDirection(
      (Math.random() * 2 - 1) * t.speed * 0.4,
      t.speed * 0.5,
      -t.speed * (0.3 + Math.random() * 0.4),
      this.velocity
    );
    this.fire.spawn(
      this.point,
      this.velocity,
      t.lifeSeconds,
      t.blockSize,
      true,
      seconds
    );
  }

  /** Hades: a large first eruption from the ladle, and then bursts of lava that fall around the truck. */
  private erupt(
    truck: Readonly<TruckState>,
    view: Readonly<TruckView>,
    seconds: number
  ): void {
    const { id, vel } = truck;
    const t = this.tuning.lava;
    if (!this.erupting.has(id)) {
      this.erupting.add(id);
      for (let i = 0; i < t.releaseCount; i++)
        this.lava(view, vel, 1.2, seconds);
    }
    if (!this.ready(JET_ID + id, t.intervalSeconds, seconds)) return;
    const burst = (seconds / LAVA_CYCLE_SECONDS) % 1 < LAVA_BURST_SHARE;
    this.lava(view, vel, burst ? 1 : LAVA_BOIL_SPEED, seconds);
  }

  /** One block of lava. `power` multiplies its speed. */
  private lava(
    view: Readonly<TruckView>,
    vel: Readonly<Vec3>,
    power: number,
    seconds: number
  ): void {
    const t = this.tuning.lava;
    view.toWorld(
      LADLE[0] + (Math.random() * 2 - 1) * 0.25,
      LADLE[1],
      LADLE[2] + (Math.random() * 2 - 1) * 0.25,
      this.point
    );
    const angle = Math.random() * Math.PI * 2;
    const out = t.speed * 0.35 * Math.random() * power;
    this.velocity.set(
      Math.cos(angle) * out + vel.x * LAVA_CARRY,
      t.speed * (0.75 + Math.random() * 0.25) * power,
      Math.sin(angle) * out + vel.z * LAVA_CARRY
    );
    this.fire.spawn(
      this.point,
      this.velocity,
      t.lifeSeconds,
      t.blockSize * (0.6 + Math.random() * 0.4),
      true,
      seconds
    );
  }

  /** An ember that rises from a burning truck. */
  private ember(id: number, view: Readonly<TruckView>, seconds: number): void {
    const t = this.tuning.fire;
    if (!this.ready(id, t.intervalSeconds, seconds)) return;
    view.toWorld(
      (Math.random() * 2 - 1) * 0.8,
      0.2,
      (Math.random() * 2 - 1) * 2,
      this.point
    );
    this.velocity.set(0, t.speed * (0.8 + Math.random() * 0.4), 0);
    this.fire.spawn(
      this.point,
      this.velocity,
      t.lifeSeconds * 1.5,
      t.blockSize,
      false,
      seconds
    );
  }

  /** One slow puff of smoke at the end of a fire. */
  private fireEnd(view: Readonly<TruckView>, seconds: number): void {
    const t = this.tuning.dust;
    view.toWorld(0, 0.6, 0, this.point);
    this.velocity.set(0, 1.5, 0);
    this.dust.spawn(
      this.point,
      this.velocity,
      t.lifeSeconds,
      PUFF_SIZE,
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

  /** Mammoth: a low ring of dust from each wheel. */
  private stomp(view: Readonly<TruckView>, seconds: number): void {
    const t = this.tuning.stomp;
    for (let wheel = 0; wheel < 4; wheel++) {
      const x = wheel % 2 === 0 ? WHEEL[0] : -WHEEL[0];
      const z = wheel < 2 ? WHEEL[1] : -WHEEL[1];
      view.toWorld(x, 0, z, this.point);
      const { x: centerX, z: centerZ } = this.point;
      for (let i = 0; i < t.releaseCount; i++) {
        const angle = (i / t.releaseCount) * Math.PI * 2;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        this.point.set(
          centerX + cos * STOMP_RADIUS,
          0.2,
          centerZ + sin * STOMP_RADIUS
        );
        this.velocity.set(cos * t.speed, 0.3, sin * t.speed);
        this.dust.spawn(
          this.point,
          this.velocity,
          t.lifeSeconds,
          t.blockSize,
          false,
          seconds
        );
      }
    }
  }

  /** Mammoth: one burst of steam from the front, at the side `x`. */
  private burst(view: Readonly<TruckView>, x: number, seconds: number): void {
    const t = this.tuning.steam;
    for (let i = 0; i < t.releaseCount; i++) {
      view.toWorld(x, NOSTRIL[1], NOSTRIL[2], this.point);
      const speed = t.speed * (0.4 + Math.random() * 0.6);
      view.toWorldDirection(
        Math.sign(x) * speed * 0.5 + (Math.random() * 2 - 1) * 0.6,
        speed * 0.4,
        speed,
        this.velocity
      );
      this.steam.spawn(
        this.point,
        this.velocity,
        t.lifeSeconds,
        t.blockSize * (0.6 + Math.random() * 0.4),
        false,
        seconds
      );
    }
  }

  /** Mammoth: dirt that flies from the thrown target at `pos`, away from the attacker. */
  chunks(
    attacker: Readonly<TruckView>,
    pos: Readonly<Vec3>,
    seconds: number
  ): void {
    const t = this.tuning.dirt;
    const { x, z } = attacker.object.position;
    const heading = Math.atan2(pos.z - z, pos.x - x);
    for (let i = 0; i < t.releaseCount; i++) {
      const angle = heading + (Math.random() * 2 - 1) * DIRT_SPREAD;
      const speed = t.speed * (0.6 + Math.random() * 0.4);
      this.point.set(pos.x, 0.3, pos.z);
      this.velocity.set(
        Math.cos(angle) * speed,
        speed * (0.25 + Math.random() * 0.2),
        Math.sin(angle) * speed
      );
      this.dust.spawn(
        this.point,
        this.velocity,
        t.lifeSeconds,
        t.blockSize * (0.7 + Math.random() * 0.3),
        true,
        seconds
      );
    }
  }

  /** Mammoth: blocks of dust that reach `radius` at the end of their life. */
  private pushRing(pos: Readonly<Vec3>, radius: number, seconds: number): void {
    const t = this.tuning.dust;
    const speed = radius / t.lifeSeconds;
    for (let i = 0; i < t.releaseCount; i++) {
      const angle = (i / t.releaseCount) * Math.PI * 2;
      this.point.set(pos.x, 0.2, pos.z);
      this.velocity.set(Math.cos(angle) * speed, 0.3, Math.sin(angle) * speed);
      this.dust.spawn(
        this.point,
        this.velocity,
        t.lifeSeconds,
        t.blockSize,
        false,
        seconds
      );
    }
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
