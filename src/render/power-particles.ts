import { Group, Vector3 } from "three";

import {
  type PowerId,
  type TrailState,
  type TruckState,
  type Vec3,
} from "@/sim/types";

import { type JunkburnerRig } from "./junkburner-rig";
import { type Ramps } from "./paint-map";
import { type TruckView } from "./truck-view";
import { V8_BLOWER, V8_PIPE_ENDS } from "./v8-truck-geometry";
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
  /** Frost: large slow vapor that creeps along the floor, and a low cold wave at the start. */
  vapor: ParticleTuning;
  /** Junkburner: dark smoke from the nozzle. `releaseCount` is the number of sparks at the launch. */
  soot: ParticleTuning;
  /** Junkburner: dust into the intake and streaks at the sides. `releaseCount` is the dust ring at the launch. */
  send: ParticleTuning;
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
  /** Hornet: the dust behind the rear tires at the dash of Sting. */
  dash: ParticleTuning;
  /** Nomad: the burst of sand that shows the push when the spikes come out. */
  sand: ParticleTuning;
  /** Nomad: the fast wall of sand on the floor. It goes to the edge of the push, so `speed` has no effect. */
  sandWave: ParticleTuning;
  /** Nomad: heavy chunks that the push throws up and out. */
  sandChunks: ParticleTuning;
  /** Demolisher: the dust below the ball, and the sparks of its hit. */
  ballDust: ParticleTuning;
  ballSparks: ParticleTuning;
  /** Gladiator: the sparks of a cut (`releaseCount`), and the small ones along the sides in the warning. */
  bladeSparks: ParticleTuning;
  /** Nomad: the splinters that fly at an attacker. */
  splinter: ParticleTuning;
  /** Frost: the ice that flies off a frozen truck at Shatter. */
  ice: ParticleTuning;
  /** Bully: the spark fan at a hit in Plow. `releaseCount` is for both sides. */
  bow: ParticleTuning;
  /** Bully: the smoke of the rear tires in the warning of Plow. */
  tireSmoke: ParticleTuning;
}

/** The first ids of the trail emitters, so that they do not share a timer with a truck. */
const TRAIL_ID = 1000;
const FROZEN_ID = 500;
/** The second and third emitters of a loaded truck. */
const JET_ID = 2000;
const SMOKE_ID = 2500;
/** The embers of a burning truck. */
const FIRE_ID = 3000;
/** Bully: the ends of the bumper (x, y and z), and the smoke of the tires in the warning. */
const BOW = [0.9, 0, 2.7] as const;
const TIRE_ID = 3500;
const BALL_ID = 4000;
const BLADE_ID = 4500;
/** Gladiator: the body part that a cut throws off, in seconds and m. */
const CUT_PART = { life: 0.9, size: 0.45 } as const;
/** Gladiator: the number of sparks when the blades go in. */
const BLADE_IN_SPARKS = 4;
/** Demolisher: the dust starts at the floor, this far below the ball. */
const BALL_HEIGHT = 0.8;
/** Demolisher: the sparks fly in this angle on each side of the path of the ball, in rad. */
const BALL_SPREAD = 0.8;
/** Bully: the bow wave leaves in this angle from the heading, on each side. In rad. */
const BOW_ANGLE = 0.95;
/** Nomad: the splinters fly in this angle on each side of the attacker, in rad. */
const SPLINTER_SPREAD = 0.6;
/** Frost: the ice flies in this angle on each side of the hit direction, in rad. It starts in this distance from the contact, in m. */
const ICE_SPREAD = 0.45;
const ICE_REACH = 1.1;
const BLACK_PUFFS = 5;
const SIDES = [1, -1] as const;
/** The size of the puff at the end of a fire, in m. */
const PUFF_SIZE = 0.6;
/** Model points, in meters before the scale. Junkburner nozzle and intake (y and z), Frost fin top
 * and mouth, Mammoth pipe ends, wheels (x and z) and nostrils, Hades spout and molten metal. */
const NOZZLE = [1.1, -3.1] as const;
const INTAKE = [1.2, -0.6] as const;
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
/** Mammoth: the dust of a stomp starts at this distance from the wheel center, out of the tire. In m. */
const STOMP_RADIUS = 0.7;
/** Mammoth: the dirt chunks fly in this angle on each side of the direction, in rad. */
const DIRT_SPREAD = 0.7;
/** Junkburner: the dust starts at this distance from the intake, and the ring at the launch has this diameter. In m. */
const SUCK_REACH = 1.4;
const RING_REACH = 4;
const SCRAP_COUNT = 4;
/** Junkburner: the smoke of the cooldown has this share of the idle interval. */
const COOLING_SHARE = 0.25;
/** The share of the trail segments that emit in one frame. */
const TRAIL_SHARE = 0.5;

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
 * Particles of the powers. Each kind has its own movement: sparks fall, embers rise, vapor creeps along
 * the floor. One draw call for each `WreckFire`.
 * AIDEV-NOTE: Visual randomness only, so `Math.random` is correct here.
 */
export class PowerParticles {
  readonly object = new Group();
  private readonly vapor: WreckFire;
  private readonly dust: WreckFire;
  private readonly soot: WreckFire;
  private readonly heat: WreckFire;
  private readonly fire: WreckFire;
  private readonly steam: WreckFire;
  private readonly splinter: WreckFire;
  private readonly ice: WreckFire;
  private readonly bowSparks: WreckFire;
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
    // Vapor has no glow, so that it does not look like neon.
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
    this.soot = new WreckFire(
      [ramps.ink[0], ramps.ink[0], ramps.navy[0]],
      fireTuning(tuning.soot),
      false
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
    this.splinter = new WreckFire(
      [ramps.bone[0], ramps.bone[0], ramps.brown[3]],
      fireTuning(tuning.splinter),
      false,
      "plate"
    );
    this.ice = new WreckFire(
      [ramps.chrome[1], ramps.cyan[2], ramps.chrome[0]],
      fireTuning(tuning.ice),
      false,
      "plate"
    );
    this.bowSparks = new WreckFire(
      [ramps.volt[1], ramps.hazard[1], ramps.hazard[0]],
      fireTuning(tuning.bow),
      true,
      "spark"
    );
    this.object.add(
      this.splinter.object,
      this.ice.object,
      this.bowSparks.object,
      this.steam.object,
      this.fire.object,
      this.soot.object,
      this.heat.object,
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
    if (view.demolisher?.swinging)
      this.ballDust(BALL_ID + truck.id, view, view.demolisher.ball, seconds);
    if (view.gladiator) this.bladeEdges(truck.id, view, seconds);
    if (view.nomad?.launched) this.sandBurst(view, seconds);
    if (view.v8Truck?.charging) this.tireSmoke(truck.id, view, seconds);
    if (view.v8Truck?.ended) this.backfire(view, seconds);
    if (view.hornet?.launched) this.dashDust(view, seconds);
    if (view.junkburner) this.jet(truck.id, view.junkburner, view, seconds);
    if (truck.powerTicks === 0) return;
    if (truck.type === "hades") this.pour(truck.id, view, seconds);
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

  /** A low ring at the release or the start of a power. */
  release(
    power: PowerId,
    pos: Readonly<Vec3>,
    radius: number,
    seconds: number
  ): void {
    if (power === "ignite")
      this.ring(this.fire, this.tuning.fire, pos, 0.8, 3, true, seconds);
    if (power === "stampede")
      this.pushRing(this.tuning.dust, pos, radius, seconds);
    if (power === "spikes") {
      this.pushRing(this.tuning.sandWave, pos, radius, seconds);
      this.sandChunks(pos, seconds);
    }
    if (power === "cryo")
      this.ring(this.vapor, this.tuning.vapor, pos, 0.3, 0.2, false, seconds);
  }

  update(seconds: number): void {
    this.vapor.update(seconds);
    this.dust.update(seconds);
    this.soot.update(seconds);
    this.heat.update(seconds);
    this.fire.update(seconds);
    this.steam.update(seconds);
    this.splinter.update(seconds);
    this.ice.update(seconds);
    this.bowSparks.update(seconds);
  }

  clear(): void {
    this.nextAt.clear();
    this.vapor.clear();
    this.dust.clear();
    this.soot.clear();
    this.heat.clear();
    this.fire.clear();
    this.steam.clear();
    this.splinter.clear();
    this.ice.clear();
    this.bowSparks.clear();
    this.burning.clear();
    this.erupting.clear();
  }

  dispose(): void {
    this.vapor.dispose();
    this.dust.dispose();
    this.soot.dispose();
    this.heat.dispose();
    this.fire.dispose();
    this.steam.dispose();
    this.splinter.dispose();
    this.ice.dispose();
    this.bowSparks.dispose();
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

  /** Junkburner: a smoke puff of the jet while idle, and the dust, the sparks and the streaks of Full Send. */
  private jet(
    id: number,
    rig: Readonly<JunkburnerRig>,
    view: Readonly<TruckView>,
    seconds: number
  ): void {
    const { soot, send } = this.tuning;
    if (rig.launched) this.launch(view, seconds);
    if (rig.charge > 0) {
      if (this.ready(id, send.intervalSeconds, seconds))
        this.suck(view, seconds);
      return;
    }
    if (rig.kicking || rig.overspeed) {
      if (this.ready(id, send.intervalSeconds * 2, seconds)) {
        this.streak(view, seconds);
      }
      return;
    }
    const interval = soot.intervalSeconds * (rig.cooling ? COOLING_SHARE : 1);
    if (!rig.coughed && !this.ready(id, interval, seconds)) return;
    view.toWorld(0, NOZZLE[0], NOZZLE[1], this.point);
    view.toWorldDirection(0, 0.7, -soot.speed, this.velocity);
    const size = soot.blockSize * (rig.cooling ? 0.7 : 1);
    this.soot.spawn(
      this.point,
      this.velocity,
      soot.lifeSeconds,
      size,
      false,
      seconds
    );
    // The number of the puff selects the weak spark.
    if (rig.cooling || Math.floor(seconds / soot.intervalSeconds) % 3 > 0)
      return;
    this.fire.spawn(
      this.point,
      this.velocity,
      this.tuning.fire.lifeSeconds,
      this.tuning.fire.blockSize,
      true,
      seconds
    );
  }

  /** Dust that goes into the intake. It starts around the intake and arrives there at the end of its life. */
  private suck(view: Readonly<TruckView>, seconds: number): void {
    const { lifeSeconds, blockSize } = this.tuning.send;
    const angle = Math.random() * Math.PI;
    const x = Math.cos(angle) * SUCK_REACH;
    const y = Math.sin(angle) * SUCK_REACH;
    view.toWorld(x, INTAKE[0] + y, INTAKE[1] + SUCK_REACH / 2, this.point);
    view.toWorldDirection(
      -x / lifeSeconds,
      -y / lifeSeconds,
      -SUCK_REACH / 2 / lifeSeconds,
      this.velocity
    );
    this.dust.spawn(
      this.point,
      this.velocity,
      lifeSeconds,
      blockSize,
      false,
      seconds
    );
  }

  /** A dust ring behind the truck, and sparks and burning scraps that fly back. */
  private launch(view: Readonly<TruckView>, seconds: number): void {
    const { send, dust, soot, fire } = this.tuning;
    view.toWorld(0, 0, NOZZLE[1] - 0.4, this.point);
    const { x, z } = this.point;
    for (let i = 0; i < send.releaseCount; i++) {
      const angle = (i / send.releaseCount) * Math.PI * 2;
      this.point.set(x, 0.25, z);
      this.velocity.set(Math.cos(angle), 0.1, Math.sin(angle));
      this.velocity.multiplyScalar(RING_REACH / 2 / dust.lifeSeconds);
      this.dust.spawn(
        this.point,
        this.velocity,
        dust.lifeSeconds,
        dust.blockSize,
        false,
        seconds
      );
    }
    for (let i = 0; i < soot.releaseCount + SCRAP_COUNT; i++) {
      const scrap = i < SCRAP_COUNT;
      view.toWorld(0, NOZZLE[0], NOZZLE[1], this.point);
      view.toWorldDirection(
        (Math.random() * 2 - 1) * 3,
        2 + Math.random() * 3,
        -4 - Math.random() * 5,
        this.velocity
      );
      this.fire.spawn(
        this.point,
        this.velocity,
        fire.lifeSeconds * (scrap ? 2.2 : 1),
        fire.blockSize * (scrap ? 1.8 : 1),
        true,
        seconds
      );
    }
  }

  /** A short light streak at the side of the truck, and dust from a rear wheel. */
  private streak(view: Readonly<TruckView>, seconds: number): void {
    const { send, dust } = this.tuning;
    const side = this.side();
    view.toWorld(
      side * 1.5,
      0.2 + Math.random() * 0.9,
      Math.random() * 3 - 1,
      this.point
    );
    view.toWorldDirection(0, 0, -send.speed, this.velocity);
    this.steam.spawn(
      this.point,
      this.velocity,
      send.lifeSeconds,
      send.blockSize,
      false,
      seconds
    );
    view.toWorld(side * WHEEL[0], -0.7, -WHEEL[1], this.point);
    view.toWorldDirection(side, 0.8, -1, this.velocity);
    this.dust.spawn(
      this.point,
      this.velocity,
      dust.lifeSeconds * 0.5,
      dust.blockSize * 0.8,
      false,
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

  /** Nomad: a low burst of sand to all sides. The blocks have different speeds, so it is a cloud and not a ring. */
  private sandBurst(view: Readonly<TruckView>, seconds: number): void {
    const t = this.tuning.sand;
    for (let i = 0; i < t.releaseCount; i++) {
      const angle = ((i + Math.random()) / t.releaseCount) * Math.PI * 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      view.toWorld(cos * 1.5, -0.4, sin * 2.6, this.point);
      const speed = t.speed * (0.3 + Math.random() * 0.7);
      view.toWorldDirection(cos * speed, 1.5, sin * speed, this.velocity);
      this.dust.spawn(
        this.point,
        this.velocity,
        t.lifeSeconds,
        t.blockSize * (0.4 + Math.random() * 0.6),
        false,
        seconds
      );
    }
  }

  /** Nomad: heavy chunks that fly up and out in all directions, and then fall. */
  private sandChunks(pos: Readonly<Vec3>, seconds: number): void {
    const t = this.tuning.sandChunks;
    for (let i = 0; i < t.releaseCount; i++) {
      const angle = ((i + Math.random()) / t.releaseCount) * Math.PI * 2;
      const speed = t.speed * (0.5 + Math.random() * 0.5);
      this.point.set(
        pos.x + Math.cos(angle) * 2,
        0.3,
        pos.z + Math.sin(angle) * 2
      );
      this.velocity.set(
        Math.cos(angle) * speed,
        t.speed * (0.3 + Math.random() * 0.4),
        Math.sin(angle) * speed
      );
      this.dust.spawn(
        this.point,
        this.velocity,
        t.lifeSeconds,
        t.blockSize * (0.5 + Math.random() * 0.5),
        true,
        seconds
      );
    }
  }

  /** Demolisher: dust on the floor below the ball. */
  private ballDust(
    id: number,
    view: Readonly<TruckView>,
    ball: Readonly<Vector3>,
    seconds: number
  ): void {
    const t = this.tuning.ballDust;
    if (!this.ready(id, t.intervalSeconds, seconds)) return;
    this.point
      .copy(ball)
      .applyQuaternion(view.object.quaternion)
      .add(view.object.position);
    this.point.y -= BALL_HEIGHT;
    this.velocity.set(
      (Math.random() * 2 - 1) * t.speed,
      Math.random() * t.speed,
      (Math.random() * 2 - 1) * t.speed
    );
    this.dust.spawn(
      this.point,
      this.velocity,
      t.lifeSeconds,
      t.blockSize * (0.6 + Math.random() * 0.4),
      false,
      seconds
    );
  }

  /** Demolisher: sparks from the hit at `pos`, along the path of the ball. */
  ballSparks(
    attacker: Readonly<TruckView>,
    pos: Readonly<Vec3>,
    seconds: number
  ): void {
    const t = this.tuning.ballSparks;
    const { x, z } = attacker.object.position;
    const heading = Math.atan2(pos.x - x, z - pos.z);
    for (let i = 0; i < t.releaseCount; i++) {
      const angle = heading + (Math.random() * 2 - 1) * BALL_SPREAD;
      const speed = t.speed * (0.5 + Math.random() * 0.5);
      this.point.set(pos.x, pos.y, pos.z);
      this.velocity.set(
        Math.cos(angle) * speed,
        speed * (0.2 + Math.random() * 0.4),
        Math.sin(angle) * speed
      );
      this.bowSparks.spawn(
        this.point,
        this.velocity,
        t.lifeSeconds,
        t.blockSize,
        true,
        seconds
      );
    }
  }

  /** Gladiator: sparks run along the sides in the warning, and some more fly when the blades go in. */
  private bladeEdges(
    id: number,
    view: Readonly<TruckView>,
    seconds: number
  ): void {
    const rig = view.gladiator;
    if (!rig) return;
    const t = this.tuning.bladeSparks;
    if (rig.warning && this.ready(BLADE_ID + id, t.intervalSeconds, seconds)) {
      this.edgeSpark(view, rig.edge, 1, seconds);
      this.edgeSpark(view, rig.edge, -1, seconds);
    }
    if (!rig.closed) return;
    for (let i = 0; i < BLADE_IN_SPARKS; i++) {
      this.edgeSpark(view, rig.edge, i % 2 === 0 ? 1 : -1, seconds);
    }
  }

  private edgeSpark(
    view: Readonly<TruckView>,
    edge: Readonly<Vector3>,
    side: 1 | -1,
    seconds: number
  ): void {
    const { speed, lifeSeconds, blockSize } = this.tuning.bladeSparks;
    view.toWorld(side * edge.x, edge.y, Math.random() * 2.2 - 1.1, this.point);
    view.toWorldDirection(
      side * Math.random() * speed * 0.2,
      speed * 0.12,
      -speed * (0.2 + Math.random() * 0.3),
      this.velocity
    );
    this.bowSparks.spawn(
      this.point,
      this.velocity,
      lifeSeconds * 0.5,
      blockSize * 0.8,
      true,
      seconds
    );
  }

  /** Gladiator: long sparks fly from the cut at `pos` to the rear, and one part of the target in its color. */
  cut(
    attacker: Readonly<TruckView>,
    target: Readonly<TruckView>,
    pos: Readonly<Vec3>,
    seconds: number
  ): void {
    const t = this.tuning.bladeSparks;
    for (let i = 0; i < t.releaseCount; i++) {
      const speed = t.speed * (0.5 + Math.random() * 0.5);
      this.point.set(pos.x, pos.y + 0.3, pos.z);
      attacker.toWorldDirection(
        (Math.random() * 2 - 1) * speed * 0.35,
        speed * (0.1 + Math.random() * 0.3),
        -speed,
        this.velocity
      );
      this.bowSparks.spawn(
        this.point,
        this.velocity,
        t.lifeSeconds,
        t.blockSize,
        true,
        seconds
      );
    }
    this.point.set(pos.x, pos.y + 0.5, pos.z);
    attacker.toWorldDirection(
      (Math.random() * 2 - 1) * 3,
      7,
      -4,
      this.velocity
    );
    this.splinter.spawn(
      this.point,
      this.velocity,
      CUT_PART.life,
      CUT_PART.size,
      true,
      seconds,
      target.bodyColor
    );
  }

  /** Nomad: broken spikes that fly from the contact at the attacker. */
  splinters(
    attacker: Readonly<TruckView>,
    pos: Readonly<Vec3>,
    seconds: number
  ): void {
    const t = this.tuning.splinter;
    const { x, z } = attacker.object.position;
    const heading = Math.atan2(z - pos.z, x - pos.x);
    for (let i = 0; i < t.releaseCount; i++) {
      const angle = heading + (Math.random() * 2 - 1) * SPLINTER_SPREAD;
      const speed = t.speed * (0.6 + Math.random() * 0.4);
      this.point.set(pos.x, pos.y + 0.5, pos.z);
      this.velocity.set(
        Math.cos(angle) * speed,
        speed * (0.3 + Math.random() * 0.4),
        Math.sin(angle) * speed
      );
      this.splinter.spawn(
        this.point,
        this.velocity,
        t.lifeSeconds,
        t.blockSize * (0.8 + Math.random() * 0.4),
        true,
        seconds
      );
    }
  }

  /** Frost: the ice of a frozen truck breaks at `pos`, and its pieces fly away from the attacker. */
  shatter(
    attacker: Readonly<TruckView>,
    pos: Readonly<Vec3>,
    seconds: number
  ): void {
    const t = this.tuning.ice;
    const { x, z } = attacker.object.position;
    const heading = Math.atan2(pos.z - z, pos.x - x);
    for (let i = 0; i < t.releaseCount; i++) {
      const angle = heading + (Math.random() * 2 - 1) * ICE_SPREAD;
      const speed = t.speed * (0.5 + Math.random() * 0.5);
      this.point.set(
        pos.x + (Math.random() * 2 - 1) * ICE_REACH,
        pos.y + Math.random() * 0.8,
        pos.z + (Math.random() * 2 - 1) * ICE_REACH
      );
      this.velocity.set(
        Math.cos(angle) * speed,
        speed * (0.25 + Math.random() * 0.4),
        Math.sin(angle) * speed
      );
      this.ice.spawn(
        this.point,
        this.velocity,
        t.lifeSeconds,
        t.blockSize * (0.6 + Math.random() * 0.6),
        true,
        seconds
      );
    }
  }

  /** Bully: sparks to both sides of the bumper, as water at the bow of a ship. */
  bow(view: Readonly<TruckView>, seconds: number): void {
    const t = this.tuning.bow;
    for (let i = 0; i < t.releaseCount; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const angle = BOW_ANGLE + (Math.random() - 0.5) * 0.7;
      const speed = t.speed * (0.5 + Math.random() * 0.5);
      view.toWorld(side * BOW[0], BOW[1], BOW[2], this.point);
      view.toWorldDirection(
        side * Math.sin(angle) * speed,
        speed * (0.15 + Math.random() * 0.35),
        Math.cos(angle) * speed,
        this.velocity
      );
      this.bowSparks.spawn(
        this.point,
        this.velocity,
        t.lifeSeconds * (0.7 + Math.random() * 0.3),
        t.blockSize,
        true,
        seconds
      );
    }
  }

  /** Bully: thick smoke from the rear tires. */
  private tireSmoke(
    id: number,
    view: Readonly<TruckView>,
    seconds: number
  ): void {
    const t = this.tuning.tireSmoke;
    if (!this.ready(TIRE_ID + id, t.intervalSeconds, seconds)) return;
    for (const side of SIDES) {
      view.toWorld(side * WHEEL[0], 0, -WHEEL[1] - 0.5, this.point);
      this.point.y = t.blockSize * 0.5;
      view.toWorldDirection(
        side * t.speed * Math.random(),
        0.8 + Math.random(),
        -t.speed * (0.5 + Math.random() * 0.5),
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

  /** Bully: one bang from the pipes and black smoke from the engine at the end of Plow. */
  private backfire(view: Readonly<TruckView>, seconds: number): void {
    const { fire, soot } = this.tuning;
    const [x, y, z] = V8_PIPE_ENDS[1];
    for (let i = 0; i < fire.releaseCount; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      view.toWorld(side * x, y, z, this.point);
      const speed = fire.speed * (1 + Math.random());
      view.toWorldDirection(
        side * speed,
        1 + Math.random(),
        -speed,
        this.velocity
      );
      this.fire.spawn(
        this.point,
        this.velocity,
        fire.lifeSeconds,
        fire.blockSize * 1.5,
        true,
        seconds
      );
    }
    for (let i = 0; i < BLACK_PUFFS; i++) {
      view.toWorld(...V8_BLOWER, this.point);
      this.velocity.set(
        Math.random() * 2 - 1,
        2 + Math.random() * 1.5,
        Math.random() * 2 - 1
      );
      this.soot.spawn(
        this.point,
        this.velocity,
        soot.lifeSeconds * (0.8 + Math.random() * 0.4),
        soot.blockSize * 1.5,
        false,
        seconds
      );
    }
  }

  /** Hornet: a small puff of dust behind the two rear tires. */
  private dashDust(view: Readonly<TruckView>, seconds: number): void {
    const t = this.tuning.dash;
    for (let i = 0; i < t.releaseCount; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      view.toWorld(side * WHEEL[0], 0, -WHEEL[1] - 0.6, this.point);
      this.point.y = t.blockSize * 0.5;
      view.toWorldDirection(
        side * Math.random(),
        0.5 + Math.random(),
        -t.speed * (0.4 + Math.random() * 0.6),
        this.velocity
      );
      this.dust.spawn(
        this.point,
        this.velocity,
        t.lifeSeconds,
        t.blockSize * (0.7 + Math.random() * 0.5),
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
  private pushRing(
    t: Readonly<ParticleTuning>,
    pos: Readonly<Vec3>,
    radius: number,
    seconds: number
  ): void {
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
