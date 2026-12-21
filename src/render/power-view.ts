import {
  BufferGeometry,
  DataTexture,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  RingGeometry,
  Sprite,
  SpriteMaterial,
  type Vector3,
} from "three";

import { type PowerId, type TruckState, type Vec3 } from "@/sim/types";

import { EFFECT_LAYER } from "./layers";
import { type Ramps } from "./paint-map";

/** 8×8 pixels. "1" is a pixel of the bolt. */
const BOLT = [
  "00011110",
  "00111100",
  "01111000",
  "11111110",
  "00011100",
  "00111000",
  "00110000",
  "01100000",
];
const BOLT_PIXELS = 8;

/** In meters. */
const LOAD_RADIUS = 3;
const LOAD_WIDTH = 0.35;
const STUN_ICON_HEIGHT = 3.4;
const STUN_ICON_SIZE = 1.2;
const RING_WIDTH = 0.5;
const FLASH_SIZE = 6;
/** In seconds. */
const RING_SECONDS = 0.35;
const FLASH_SECONDS = 0.05;
/** The share of the frames in which the arcs of a loaded truck show. */
const CRACKLE_SHARE = 0.7;
/** Cyberpunk: the load ring turns one step of 7.5° this many times each second, and pulses this many times. */
const TURN_STEPS_PER_SECOND = 12;
const PULSE_PER_SECOND = 2.5;
/** The size of a pulse, as a share of the ring. */
const PULSE_SIZE = 0.15;
/** Frost and Toxic have vapor and acid, so their rings are see-through. */
const SUBTLE_OPACITY = 0.35;
const BLINK_SPEED = 12;
/** The branching bolt of the release: a stepped trunk from the sky and one branch. */
const BOLT_SECONDS = 0.12;
const BOLT_HEIGHT = 9;
const TRUNK_SEGMENTS = 6;
const BRANCH_SEGMENTS = 3;
const BOLT_STEP = 0.5;

const createBolt = (): DataTexture => {
  const data = new Uint8Array(BOLT_PIXELS * BOLT_PIXELS * 4).fill(255);
  for (let y = 0; y < BOLT_PIXELS; y++) {
    for (let x = 0; x < BOLT_PIXELS; x++) {
      // The rows go from the top, and the texture goes from the bottom.
      const i = ((BOLT_PIXELS - 1 - y) * BOLT_PIXELS + x) * 4;
      data[i + 3] = BOLT[y][x] === "1" ? 255 : 0;
    }
  }
  const texture = new DataTexture(data, BOLT_PIXELS, BOLT_PIXELS);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
};

const onEffectLayer = <T extends Mesh | Sprite>(object: T): T => {
  object.layers.set(EFFECT_LAYER);
  return object;
};

interface TruckMarks {
  /** The hex ring of a loaded or active power. It crackles. */
  load: Mesh;
  /** The icon above a stunned, frozen or locked truck. */
  stun: Sprite;
}

/** The two colors of the load ring of each type, and the color of the release ring of each power. */
interface PowerColors {
  load: Record<string, [MeshBasicMaterial, MeshBasicMaterial]>;
  ring: Record<PowerId, MeshBasicMaterial>;
}

/**
 * The look of the powers. Each type has a crackling hex ring while its power is loaded, charged or on. Thunder: a white
 * flash, a branching bolt and a shock ring at the release. EMP: a cyan shock ring. Drain, Cryo and Toxic: a short ring
 * at the truck. The vapor and the acid of the trails are in `PowerParticles`. An icon shows above a stunned, frozen or locked truck.
 */
export class PowerView {
  readonly object = new Group();
  private readonly hex = new RingGeometry(
    LOAD_RADIUS - LOAD_WIDTH,
    LOAD_RADIUS,
    6
  ).rotateX(-Math.PI / 2);
  /** A unit ring. The scale gives its radius. */
  private readonly ringGeometry = new RingGeometry(
    1 - RING_WIDTH / 12,
    1,
    24
  ).rotateX(-Math.PI / 2);
  private readonly bolt = createBolt();
  private readonly white: MeshBasicMaterial;
  private readonly cyan: MeshBasicMaterial;
  private readonly ringMaterial: MeshBasicMaterial;
  private readonly stunMaterial: SpriteMaterial;
  private readonly flashMaterial: SpriteMaterial;
  private readonly ring: Mesh;
  private readonly flash: Sprite;
  private readonly boltGeometry = new BufferGeometry();
  private readonly boltMaterial: LineBasicMaterial;
  private readonly strikeBolt: LineSegments;
  private readonly marks: TruckMarks[] = [];
  private readonly colors: PowerColors;
  private readonly freezeMaterial: SpriteMaterial;
  private readonly lockMaterial: SpriteMaterial;
  private strikeBoltOn = false;
  /** In seconds. A negative value is no strike. */
  private strikeStart = -1;
  private strikeRadius = 0;

  constructor(ramps: Ramps) {
    this.white = new MeshBasicMaterial({ color: ramps.chrome[1] });
    this.cyan = new MeshBasicMaterial({ color: ramps.volt[0] });
    this.ringMaterial = new MeshBasicMaterial({ color: ramps.volt[1] });
    const basic = (color: string) => new MeshBasicMaterial({ color });
    const subtle = (color: string) =>
      new MeshBasicMaterial({
        color,
        transparent: true,
        opacity: SUBTLE_OPACITY,
        depthWrite: false,
      });
    const cyanRing = basic(ramps.cyan[2]);
    const frostRing = subtle(ramps.blue[2]);
    const bloodRing = basic(ramps.blood[2]);
    const toxicRing = subtle(ramps.toxic[2]);
    const stampedeRing = basic(ramps.hazard[1]);
    this.colors = {
      load: {
        thunder: [this.white, this.cyan],
        default: [cyanRing, basic(ramps.magenta[1])],
        frost: [frostRing, subtle(ramps.chrome[1])],
        dracula: [bloodRing, basic(ramps.ink[0])],
        toxic: [toxicRing, subtle(ramps.hazard[1])],
        mammoth: [stampedeRing, basic(ramps.brown[2])],
      },
      ring: {
        thunder: this.ringMaterial,
        emp: cyanRing,
        cryo: frostRing,
        drain: bloodRing,
        toxic: toxicRing,
        stampede: stampedeRing,
      },
    };
    this.boltMaterial = new LineBasicMaterial({ color: ramps.volt[1] });
    this.boltGeometry.setAttribute(
      "position",
      new Float32BufferAttribute(
        new Float32Array((TRUNK_SEGMENTS + BRANCH_SEGMENTS) * 2 * 3),
        3
      )
    );
    this.strikeBolt = new LineSegments(this.boltGeometry, this.boltMaterial);
    this.strikeBolt.frustumCulled = false;
    this.strikeBolt.layers.set(EFFECT_LAYER);
    this.strikeBolt.visible = false;
    this.stunMaterial = new SpriteMaterial({
      map: this.bolt,
      color: ramps.chrome[1],
      alphaTest: 0.5,
    });
    this.flashMaterial = new SpriteMaterial({ color: ramps.chrome[1] });
    this.freezeMaterial = new SpriteMaterial({
      map: this.bolt,
      color: ramps.cyan[1],
      alphaTest: 0.5,
    });
    this.lockMaterial = new SpriteMaterial({
      map: this.bolt,
      color: ramps.magenta[1],
      alphaTest: 0.5,
    });
    this.ring = onEffectLayer(new Mesh(this.ringGeometry, this.ringMaterial));
    this.flash = onEffectLayer(new Sprite(this.flashMaterial));
    this.flash.scale.setScalar(FLASH_SIZE);
    this.ring.visible = false;
    this.flash.visible = false;
    this.object.add(this.ring, this.flash, this.strikeBolt);
  }

  /** `seconds` is the time of the release. A power without a radius gets a short ring at the truck. */
  strike(
    power: PowerId,
    pos: Readonly<Vec3>,
    radius: number,
    seconds: number
  ): void {
    this.strikeStart = seconds;
    this.strikeRadius = radius > 0 ? radius : LOAD_RADIUS;
    this.strikeBoltOn = power === "thunder";
    this.ring.material = this.colors.ring[power];
    this.ring.position.set(pos.x, 0.15, pos.z);
    this.flash.position.set(pos.x, pos.y + 1, pos.z);
    if (this.strikeBoltOn) this.shapeBolt(pos);
  }

  update(seconds: number): void {
    const age = seconds - this.strikeStart;
    const active = this.strikeStart >= 0 && age >= 0;
    this.flash.visible = this.strikeBoltOn && active && age < FLASH_SECONDS;
    this.strikeBolt.visible = this.strikeBoltOn && active && age < BOLT_SECONDS;
    this.ring.visible = active && age < RING_SECONDS;
    if (!this.ring.visible) return;
    // Whole steps of the radius, so that the ring grows in stepped jumps.
    const step = Math.ceil((age / RING_SECONDS) * 4) / 4;
    this.ring.scale.setScalar(Math.max(0.25, step) * this.strikeRadius);
  }

  /** `index` is the index in `SimState.trucks`. */
  updateTruck(
    index: number,
    position: Readonly<Vector3>,
    truck: Readonly<TruckState>,
    seconds: number
  ): void {
    const { load, stun } = this.marksOf(index);
    const loaded = truck.powerTicks > 0 && truck.hp > 0;
    // AIDEV-NOTE: Visual randomness only, so `Math.random` is correct here.
    const pair = this.colors.load[truck.type] ?? this.colors.load.thunder;
    if (truck.type === "default") {
      // Cyberpunk: the ring stays on, turns in steps and pulses. The other types crackle.
      const beat = (seconds * PULSE_PER_SECOND) % 1;
      load.visible = loaded;
      load.rotation.y =
        Math.floor(seconds * TURN_STEPS_PER_SECOND) * (Math.PI / 24);
      load.scale.setScalar(1 + (PULSE_SIZE * Math.floor((1 - beat) * 3)) / 3);
      load.material = pair[beat < 0.5 ? 0 : 1];
    } else {
      load.visible = loaded && Math.random() < CRACKLE_SHARE;
      load.rotation.y = Math.floor(Math.random() * 6) * (Math.PI / 3) + 0.3;
      load.scale.setScalar(1);
      load.material = pair[Math.random() < 0.5 ? 0 : 1];
    }
    load.position.set(position.x, 0.12, position.z);
    if (truck.frozenTicks > 0) stun.material = this.freezeMaterial;
    else if (truck.stunTicks > 0) stun.material = this.stunMaterial;
    else stun.material = this.lockMaterial;
    const status =
      truck.stunTicks > 0 || truck.frozenTicks > 0 || truck.powerLockTicks > 0;
    stun.visible =
      status && truck.hp > 0 && Math.floor(seconds * BLINK_SPEED) % 2 === 0;
    stun.position.set(position.x, position.y + STUN_ICON_HEIGHT, position.z);
  }

  dispose(): void {
    this.hex.dispose();
    this.ringGeometry.dispose();
    this.bolt.dispose();
    this.white.dispose();
    this.cyan.dispose();
    this.ringMaterial.dispose();
    this.stunMaterial.dispose();
    this.flashMaterial.dispose();
    this.boltGeometry.dispose();
    this.boltMaterial.dispose();
    this.freezeMaterial.dispose();
    this.lockMaterial.dispose();
    const own = new Set<MeshBasicMaterial>(Object.values(this.colors.ring));
    for (const pair of Object.values(this.colors.load)) {
      for (const material of pair) own.add(material);
    }
    for (const material of own) material.dispose();
  }

  /** A new stepped bolt from the sky to `pos`, with one branch. Visual randomness only. */
  private shapeBolt(pos: Readonly<Vec3>): void {
    const position = this.boltGeometry.getAttribute("position");
    const offset = () => Math.round(Math.random() * 4 - 2) * BOLT_STEP;
    let vertex = 0;
    let x = pos.x + offset();
    let y = pos.y + BOLT_HEIGHT;
    let z = pos.z + offset();
    let branchX = x;
    let branchY = y;
    let branchZ = z;
    for (let i = 1; i <= TRUNK_SEGMENTS; i++) {
      const end = i === TRUNK_SEGMENTS;
      const nx = end ? pos.x : pos.x + offset();
      const ny = pos.y + BOLT_HEIGHT * (1 - i / TRUNK_SEGMENTS);
      const nz = end ? pos.z : pos.z + offset();
      position.setXYZ(vertex++, x, y, z);
      position.setXYZ(vertex++, nx, ny, nz);
      if (i === 2) {
        branchX = nx;
        branchY = ny;
        branchZ = nz;
      }
      x = nx;
      y = ny;
      z = nz;
    }
    for (let i = 0; i < BRANCH_SEGMENTS; i++) {
      const nx = branchX + BOLT_STEP * 2 + offset();
      const ny = branchY - BOLT_HEIGHT / TRUNK_SEGMENTS;
      const nz = branchZ + offset();
      position.setXYZ(vertex++, branchX, branchY, branchZ);
      position.setXYZ(vertex++, nx, ny, nz);
      branchX = nx;
      branchY = ny;
      branchZ = nz;
    }
    position.needsUpdate = true;
  }

  /** The marks of a new truck. This allocates only once for each truck. */
  private marksOf(index: number): TruckMarks {
    while (this.marks.length <= index) {
      const load = onEffectLayer(new Mesh(this.hex, this.white));
      const stun = onEffectLayer(new Sprite(this.stunMaterial));
      stun.scale.setScalar(STUN_ICON_SIZE);
      this.marks.push({ load, stun });
      this.object.add(load, stun);
    }
    return this.marks[index];
  }
}
