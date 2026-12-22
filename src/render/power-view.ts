import {
  BufferGeometry,
  CircleGeometry,
  Color,
  DataTexture,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  type Object3D,
  RingGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
} from "three";

import { type PowerId, type TruckState, type Vec3 } from "@/sim/types";
import { POISON_SLOTS } from "@/sim/vehicle/truck";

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
/** A small bat: two ears, a wide flat wing span and a scalloped lower edge, so that it does not look like a heart. */
const BAT = [
  "00000000",
  "00000000",
  "00100100",
  "10111101",
  "11111111",
  "11111111",
  "10011001",
  "00000000",
];
const BOLT_PIXELS = 8;

/** In meters. */
const LOAD_RADIUS = 3;
const LOAD_WIDTH = 0.35;
const STUN_ICON_HEIGHT = 3.4;
const STUN_ICON_SIZE = 1.2;
/** The poison flasks have the place of the stun icon, or go above it when the truck also has a status. In m. */
const POISON_ICON_HEIGHT = 3.4;
const POISON_ICON_RAISE = 1.3;
const POISON_ICON_SIZE = 1;
const POISON_ICON_GAP = 1.1;
const RING_WIDTH = 0.5;
/** Thunder: small bolts that jump around a stunned truck. In m. */
const SPARK_COUNT = 3;
const SPARK_SIZE = 0.8;
const SPARK_REACH = 2.2;
const SPARK_SECONDS = 0.08;
const SPARK_ON_SHARE = 0.6;
/** Dracula with Drain loaded: bats that circle above the truck in steps. In m. */
const BAT_COUNT = 3;
const BAT_SIZE = 0.8;
const BAT_RADIUS = 1.8;
const BAT_HEIGHT = 2.8;
const BAT_STEPS_PER_SECOND = 8;
const BAT_STEPS_PER_TURN = 16;
/** Toxic in Venom Strike and Hades in Ignite: the time between two small volcano puddles, and their radius. */
const DROP_SECONDS = 0.45;
const DROP_RADIUS = 0.45;
/** Acid puddles of a Venom Strike punch: one large puddle at the target and small ones around it. */
const PUDDLE_SLOTS = 16;
const PUDDLES_PER_SPLASH = 4;
/** About the time of a poison stack. The puddle shrinks in steps in the last third. */
const PUDDLE_SECONDS = 3;
const PUDDLE_RADIUS = 1.6;
const PUDDLE_SPREAD = 2.4;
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

/** The acid flask above a poisoned truck: a neck with a lip, and a round body. */
const FLASK = [
  "00111100",
  "00011000",
  "00011000",
  "00111100",
  "01111110",
  "11111111",
  "11111111",
  "01111110",
] as const;

/** The flame above a burning truck. */
const FLAME = [
  "00010000",
  "00011000",
  "00111010",
  "01111110",
  "11111111",
  "11101111",
  "11000110",
  "01100100",
] as const;

/** The flames on a burning truck: 3 pictures. "1" is the red edge, "2" is orange and "3" is the yellow center. */
const FIRE_FRAMES = [
  [
    "00010000",
    "00011000",
    "01012000",
    "01122010",
    "11223110",
    "12233211",
    "12333221",
    "01233210",
  ],
  [
    "00001000",
    "00010000",
    "00112001",
    "10122110",
    "11232211",
    "12233221",
    "12333321",
    "01233210",
  ],
  [
    "00000100",
    "00100000",
    "00110100",
    "00121100",
    "01223210",
    "11233211",
    "12233321",
    "01233210",
  ],
] as const;
const FIRE_STEPS_PER_SECOND = 8;
/** The size of a flame in m. */
const FIRE_WIDTH = 1;
const FIRE_HEIGHT = 1.4;
/** The feet of the flames on the hood, the roof and the bed, relative to the truck. In m. */
const FIRE_POINTS = [
  [0.35, 0.65, 1.5],
  [-0.25, 1.35, -0.1],
  [0.3, 0.7, -1.6],
] as const;
const FIRE_ICON_SIZE = 1;
/** The icon is above the HP bar and the roof flame. In m. */
const FIRE_ICON_RAISE = 1.2;
/** Ignite: the disc at the target of a new fire. */
const DISC = [
  "00111100",
  "01111110",
  "11111111",
  "11111111",
  "11111111",
  "11111111",
  "01111110",
  "00111100",
] as const;
const DISC_SIZE = 2.4;
const DISC_SECONDS = 0.1;

/** A picture of 8×8 pixels. Each digit above 0 is a color of `colors`, from 1. */
const createPicture = (
  rows: readonly string[],
  colors: readonly string[]
): DataTexture => {
  const data = new Uint8Array(BOLT_PIXELS * BOLT_PIXELS * 4);
  const rgb = colors.map((color) => new Color(color).getHex());
  for (let y = 0; y < BOLT_PIXELS; y++) {
    for (let x = 0; x < BOLT_PIXELS; x++) {
      const digit = Number(rows[y][x]);
      if (digit === 0) continue;
      const hex = rgb[digit - 1];
      const i = ((BOLT_PIXELS - 1 - y) * BOLT_PIXELS + x) * 4;
      data[i] = hex >> 16;
      data[i + 1] = (hex >> 8) & 255;
      data[i + 2] = hex & 255;
      data[i + 3] = 255;
    }
  }
  const texture = new DataTexture(data, BOLT_PIXELS, BOLT_PIXELS);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
};

/** An 8×8 icon from rows of "1" (on) and "0" (off). */
const createIcon = (rows: readonly string[]): DataTexture => {
  const data = new Uint8Array(BOLT_PIXELS * BOLT_PIXELS * 4).fill(255);
  for (let y = 0; y < BOLT_PIXELS; y++) {
    for (let x = 0; x < BOLT_PIXELS; x++) {
      // The rows go from the top, and the texture goes from the bottom.
      const i = ((BOLT_PIXELS - 1 - y) * BOLT_PIXELS + x) * 4;
      data[i + 3] = rows[y][x] === "1" ? 255 : 0;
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
  /** The icon above a stunned or locked truck. */
  stun: Sprite;
  /** Small bolts that jump around a stunned truck. */
  sparks: Sprite[];
  /** The place of each spark, relative to the truck. */
  sparkOffsets: Vector3[];
  /** One acid-green flask above the truck for each Venom Strike poison stack. */
  poison: Sprite[];
  /** The flames on a burning truck, and the flame icon above it. */
  fire: Sprite[];
  fireIcon: Sprite;
  /** Dracula: the bats that circle while Drain is loaded. */
  bats: Sprite[];
  /** Toxic and Hades: the time of the next volcano puddle, in seconds. */
  nextDrop: number;
}

/** The two colors of the load ring of each type, and the color of the release ring of each power. */
interface PowerColors {
  load: Record<string, [MeshBasicMaterial, MeshBasicMaterial]>;
  ring: Record<PowerId, MeshBasicMaterial>;
}

/**
 * The look of the powers. Each type has a crackling hex ring while its power is loaded, charged or on. Thunder: a white
 * flash, a branching bolt and a shock ring at the release. EMP: a cyan shock ring. Drain and Cryo: a short ring at the
 * truck. Venom Strike: a ring at the start, and a ring that grows to the splash radius at each poison punch. A drop for
 * each poison stack shows above a truck. Ignite: a disc and a ring at each new fire, and flames on a burning truck. The vapor and the acid of the trails are in `PowerParticles`. An icon
 * shows above a stunned or locked truck. A frozen, chilled or slowed truck has no icon, because its paint shows the state.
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
  private readonly bolt = createIcon(BOLT);
  private readonly flask = createIcon(FLASK);
  private readonly bat = createIcon(BAT);
  private readonly flame = createIcon(FLAME);
  private readonly disc = createIcon(DISC);
  private readonly fireMaterials: SpriteMaterial[];
  private readonly fireIconMaterial: SpriteMaterial;
  private readonly discMaterial: SpriteMaterial;
  private readonly fireDisc: Sprite;
  private fireDiscOn = false;
  private readonly batMaterial: SpriteMaterial;
  private readonly sparkMaterial: SpriteMaterial;
  private sparkStep = -1;
  /** True in a frame where the sparks jump to new places. */
  private sparkJump = false;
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
  private readonly lockMaterial: SpriteMaterial;
  private readonly poisonMaterial: SpriteMaterial;
  /** The ring of a Venom Strike punch. It is solid, so that it shows well on the floor. */
  private readonly splashMaterial: MeshBasicMaterial;
  /** An irregular flat blob. Few sides, so that its edge has steps. */
  private readonly puddleGeometry = new CircleGeometry(1, 7).rotateX(
    -Math.PI / 2
  );
  private readonly puddleMaterial: MeshBasicMaterial;
  private readonly bloodMaterial: MeshBasicMaterial;
  private readonly lavaMaterial: MeshBasicMaterial;
  private readonly puddles: Mesh[] = [];
  /** The start time of each puddle, in seconds. A negative value is a free slot. */
  private readonly puddleStarts: number[] = [];
  /** The base scale of each puddle. */
  private readonly puddleSizes: number[] = [];
  private nextPuddle = 0;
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
    const igniteRing = basic(ramps.hazard[0]);
    this.colors = {
      load: {
        thunder: [this.white, this.cyan],
        default: [cyanRing, basic(ramps.magenta[1])],
        frost: [frostRing, subtle(ramps.chrome[1])],
        dracula: [bloodRing, basic(ramps.ink[0])],
        toxic: [toxicRing, subtle(ramps.hazard[1])],
        mammoth: [stampedeRing, basic(ramps.brown[2])],
        hades: [igniteRing, basic(ramps.blood[1])],
      },
      ring: {
        thunder: this.ringMaterial,
        emp: cyanRing,
        cryo: frostRing,
        drain: bloodRing,
        toxic: toxicRing,
        stampede: stampedeRing,
        ignite: igniteRing,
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
    this.sparkMaterial = new SpriteMaterial({
      map: this.bolt,
      color: ramps.volt[1],
      alphaTest: 0.5,
    });
    this.batMaterial = new SpriteMaterial({
      map: this.bat,
      color: ramps.blood[1],
      alphaTest: 0.5,
    });
    this.lockMaterial = new SpriteMaterial({
      map: this.bolt,
      color: ramps.magenta[1],
      alphaTest: 0.5,
    });
    this.poisonMaterial = new SpriteMaterial({
      map: this.flask,
      color: ramps.toxic[1],
      alphaTest: 0.5,
    });
    this.fireMaterials = FIRE_FRAMES.map(
      (rows) =>
        new SpriteMaterial({
          map: createPicture(rows, [
            ramps.hazard[0],
            ramps.hazard[1],
            ramps.volt[1],
          ]),
          alphaTest: 0.5,
        })
    );
    this.fireIconMaterial = new SpriteMaterial({
      map: this.flame,
      color: ramps.hazard[1],
      alphaTest: 0.5,
    });
    this.discMaterial = new SpriteMaterial({
      map: this.disc,
      color: ramps.volt[1],
      alphaTest: 0.5,
      // The flash shows through the truck.
      depthTest: false,
    });
    this.fireDisc = onEffectLayer(new Sprite(this.discMaterial));
    this.fireDisc.scale.setScalar(DISC_SIZE);
    this.fireDisc.visible = false;
    this.splashMaterial = basic(ramps.toxic[1]);
    this.puddleMaterial = new MeshBasicMaterial({
      color: ramps.toxic[1],
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.bloodMaterial = this.puddleMaterial.clone();
    this.bloodMaterial.color.set(ramps.blood[1]);
    this.lavaMaterial = this.puddleMaterial.clone();
    this.lavaMaterial.color.set(ramps.hazard[1]);
    for (let i = 0; i < PUDDLE_SLOTS; i++) {
      const puddle = onEffectLayer(
        new Mesh(this.puddleGeometry, this.puddleMaterial)
      );
      puddle.visible = false;
      this.puddles.push(puddle);
      this.puddleStarts.push(-1);
      this.puddleSizes.push(1);
      this.object.add(puddle);
    }
    this.ring = onEffectLayer(new Mesh(this.ringGeometry, this.ringMaterial));
    this.flash = onEffectLayer(new Sprite(this.flashMaterial));
    this.flash.scale.setScalar(FLASH_SIZE);
    this.ring.visible = false;
    this.flash.visible = false;
    this.object.add(this.ring, this.flash, this.fireDisc, this.strikeBolt);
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
    this.fireDiscOn = power === "ignite";
    this.fireDisc.position.set(pos.x, pos.y + 0.8, pos.z);
    this.ring.material =
      power === "toxic" && radius > 0
        ? this.splashMaterial
        : this.colors.ring[power];
    this.ring.position.set(pos.x, 0.15, pos.z);
    this.flash.position.set(pos.x, pos.y + 1, pos.z);
    if (this.strikeBoltOn) this.shapeBolt(pos);
    if (power === "toxic" && radius > 0) {
      this.splash(pos, this.puddleMaterial, seconds);
    }
  }

  /** Blood puddles at the target of a Dracula bite. */
  bite(pos: Readonly<Vec3>, seconds: number): void {
    this.splash(pos, this.bloodMaterial, seconds);
  }

  /** New puddles at the target. The oldest puddles go first. Visual randomness only. */
  private splash(
    pos: Readonly<Vec3>,
    material: MeshBasicMaterial,
    seconds: number
  ): void {
    for (let i = 0; i < PUDDLES_PER_SPLASH; i++) {
      const slot = this.nextPuddle;
      this.nextPuddle = (slot + 1) % PUDDLE_SLOTS;
      const main = i === 0;
      const angle = Math.random() * Math.PI * 2;
      const away = main ? 0 : PUDDLE_SPREAD * (0.6 + Math.random() * 0.4);
      const size = PUDDLE_RADIUS * (main ? 1 : 0.3 + Math.random() * 0.3);
      const puddle = this.puddles[slot];
      puddle.material = material;
      puddle.position.set(
        pos.x + Math.cos(angle) * away,
        0.06,
        pos.z + Math.sin(angle) * away
      );
      puddle.rotation.y = Math.random() * Math.PI * 2;
      this.puddleSizes[slot] = size;
      this.puddleStarts[slot] = seconds;
    }
  }

  private updatePuddles(seconds: number): void {
    for (let i = 0; i < PUDDLE_SLOTS; i++) {
      const puddle = this.puddles[i];
      const age = seconds - this.puddleStarts[i];
      puddle.visible =
        this.puddleStarts[i] >= 0 && age >= 0 && age < PUDDLE_SECONDS;
      if (!puddle.visible) continue;
      // It grows fast at the start, then it shrinks in 3 steps in the last third.
      const grow = Math.min(1, Math.ceil((age / 0.15) * 2) / 2);
      const left = (PUDDLE_SECONDS - age) / (PUDDLE_SECONDS / 3);
      const shrink = Math.min(1, Math.ceil(left * 3) / 3);
      const size = this.puddleSizes[i] * grow * shrink;
      puddle.scale.set(size * 1.3, 1, size);
    }
  }

  update(seconds: number): void {
    const sparkStep = Math.floor(seconds / SPARK_SECONDS);
    this.sparkJump = sparkStep !== this.sparkStep;
    this.sparkStep = sparkStep;
    this.updatePuddles(seconds);
    const age = seconds - this.strikeStart;
    const active = this.strikeStart >= 0 && age >= 0;
    this.flash.visible = this.strikeBoltOn && active && age < FLASH_SECONDS;
    this.strikeBolt.visible = this.strikeBoltOn && active && age < BOLT_SECONDS;
    this.fireDisc.visible = this.fireDiscOn && active && age < DISC_SECONDS;
    this.ring.visible = active && age < RING_SECONDS;
    if (!this.ring.visible) return;
    // Whole steps of the radius, so that the ring grows in stepped jumps.
    const step = Math.ceil((age / RING_SECONDS) * 4) / 4;
    this.ring.scale.setScalar(Math.max(0.25, step) * this.strikeRadius);
  }

  /** `index` is the index in `SimState.trucks`. */
  updateTruck(
    index: number,
    object: Readonly<Object3D>,
    truck: Readonly<TruckState>,
    seconds: number
  ): void {
    const { position } = object;
    const marks = this.marksOf(index);
    const { load, stun, poison, sparks, sparkOffsets } = marks;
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
    stun.material = truck.stunTicks > 0 ? this.stunMaterial : this.lockMaterial;
    const status =
      truck.frozenTicks === 0 &&
      (truck.stunTicks > 0 || truck.powerLockTicks > 0);
    this.updateSparks(sparks, sparkOffsets, position, truck);
    stun.visible =
      status && truck.hp > 0 && Math.floor(seconds * BLINK_SPEED) % 2 === 0;
    stun.position.set(position.x, position.y + STUN_ICON_HEIGHT, position.z);
    const height = POISON_ICON_HEIGHT + (status ? POISON_ICON_RAISE : 0);
    this.updatePoison(poison, position, height, truck, seconds);
    const poisoned = poison[0].visible;
    this.updateFire(
      marks,
      object,
      height + (poisoned ? POISON_ICON_RAISE : 0),
      truck.fireTicks > 0 && truck.hp > 0,
      seconds
    );
    this.updateBats(
      marks.bats,
      position,
      loaded && truck.type === "dracula",
      seconds
    );
    const lava = truck.type === "hades";
    if (
      loaded &&
      (lava || truck.type === "toxic") &&
      seconds >= marks.nextDrop
    ) {
      marks.nextDrop = seconds + DROP_SECONDS;
      const material = lava ? this.lavaMaterial : this.puddleMaterial;
      this.drop(position, material, seconds);
    }
  }

  /** Flames on the hood, the roof and the bed, each with a different picture, and the icon above the truck. */
  private updateFire(
    { fire, fireIcon }: TruckMarks,
    { position, quaternion }: Readonly<Object3D>,
    height: number,
    on: boolean,
    seconds: number
  ): void {
    const { fireMaterials } = this;
    const step = Math.floor(seconds * FIRE_STEPS_PER_SECOND);
    for (let i = 0; i < fire.length; i++) {
      const flame = fire[i];
      flame.visible = on;
      if (!on) continue;
      const [x, y, z] = FIRE_POINTS[i];
      flame.material = fireMaterials[(step + i) % fireMaterials.length];
      flame.position.set(x, y, z).applyQuaternion(quaternion).add(position);
    }
    fireIcon.visible = on;
    fireIcon.position.set(
      position.x,
      position.y + height + FIRE_ICON_RAISE,
      position.z
    );
  }

  /** Bats that circle above the truck in steps, each at its own height. */
  private updateBats(
    bats: readonly Sprite[],
    position: Readonly<Vector3>,
    on: boolean,
    seconds: number
  ): void {
    const step = Math.floor(seconds * BAT_STEPS_PER_SECOND);
    for (let i = 0; i < bats.length; i++) {
      const bat = bats[i];
      bat.visible = on;
      if (!on) continue;
      const angle =
        ((step + (i * BAT_STEPS_PER_TURN) / bats.length) / BAT_STEPS_PER_TURN) *
        Math.PI *
        2;
      bat.position.set(
        position.x + Math.cos(angle) * BAT_RADIUS,
        position.y + BAT_HEIGHT + ((step + i) % 2) * 0.3,
        position.z + Math.sin(angle) * BAT_RADIUS
      );
    }
  }

  /** Toxic and Hades: one small puddle where a volcano drop lands near the truck. Visual randomness only. */
  private drop(
    pos: Readonly<Vector3>,
    material: MeshBasicMaterial,
    seconds: number
  ): void {
    const slot = this.nextPuddle;
    this.nextPuddle = (slot + 1) % PUDDLE_SLOTS;
    const angle = Math.random() * Math.PI * 2;
    const away = PUDDLE_SPREAD * (0.8 + Math.random() * 0.6);
    const puddle = this.puddles[slot];
    puddle.material = material;
    puddle.position.set(
      pos.x + Math.cos(angle) * away,
      0.06,
      pos.z + Math.sin(angle) * away
    );
    puddle.rotation.y = Math.random() * Math.PI * 2;
    this.puddleSizes[slot] = DROP_RADIUS * (0.7 + Math.random() * 0.6);
    this.puddleStarts[slot] = seconds;
  }

  /** Bolts at random places around a stunned truck. They jump to new places in steps. Visual randomness only. */
  private updateSparks(
    sparks: readonly Sprite[],
    offsets: readonly Vector3[],
    position: Readonly<Vector3>,
    truck: Readonly<TruckState>
  ): void {
    const on = truck.stunTicks > 0 && truck.hp > 0;
    for (let i = 0; i < sparks.length; i++) {
      const spark = sparks[i];
      const offset = offsets[i];
      if (!on) {
        spark.visible = false;
        continue;
      }
      if (this.sparkJump) {
        spark.visible = Math.random() < SPARK_ON_SHARE;
        offset.set(
          (Math.random() * 2 - 1) * SPARK_REACH,
          0.4 + Math.random() * 1.6,
          (Math.random() * 2 - 1) * SPARK_REACH
        );
      }
      spark.position.copy(position).add(offset);
    }
  }

  /** One flask for each poison stack, in a row above the truck. They flicker off each 0.5 s. */
  private updatePoison(
    drops: readonly Sprite[],
    position: Readonly<Vector3>,
    height: number,
    truck: Readonly<TruckState>,
    seconds: number
  ): void {
    let count = 0;
    for (let i = 0; i < POISON_SLOTS; i++) {
      if (truck.poisonTicks[i] > 0) count += 1;
    }
    const flicker = (seconds * 2) % 1 < 0.1;
    for (let i = 0; i < drops.length; i++) {
      const drop = drops[i];
      drop.visible = truck.hp > 0 && i < count && !flicker;
      const x = (i - (count - 1) / 2) * POISON_ICON_GAP;
      drop.position.set(position.x + x, position.y + height, position.z);
    }
  }

  dispose(): void {
    this.hex.dispose();
    this.ringGeometry.dispose();
    this.bolt.dispose();
    this.flask.dispose();
    this.bat.dispose();
    this.flame.dispose();
    this.disc.dispose();
    for (const material of this.fireMaterials) {
      material.map?.dispose();
      material.dispose();
    }
    this.fireIconMaterial.dispose();
    this.discMaterial.dispose();
    this.batMaterial.dispose();
    this.sparkMaterial.dispose();
    this.white.dispose();
    this.cyan.dispose();
    this.ringMaterial.dispose();
    this.stunMaterial.dispose();
    this.flashMaterial.dispose();
    this.boltGeometry.dispose();
    this.boltMaterial.dispose();
    this.lockMaterial.dispose();
    this.poisonMaterial.dispose();
    this.splashMaterial.dispose();
    this.puddleGeometry.dispose();
    this.puddleMaterial.dispose();
    this.bloodMaterial.dispose();
    this.lavaMaterial.dispose();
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
      const poison = Array.from({ length: POISON_SLOTS }, () => {
        const drop = onEffectLayer(new Sprite(this.poisonMaterial));
        drop.scale.setScalar(POISON_ICON_SIZE);
        return drop;
      });
      const fire = FIRE_POINTS.map(() => {
        const flame = onEffectLayer(new Sprite(this.fireMaterials[0]));
        flame.scale.set(FIRE_WIDTH, FIRE_HEIGHT, 1);
        flame.center.set(0.5, 0);
        return flame;
      });
      const fireIcon = onEffectLayer(new Sprite(this.fireIconMaterial));
      fireIcon.scale.setScalar(FIRE_ICON_SIZE);
      const sparks = Array.from({ length: SPARK_COUNT }, () => {
        const spark = onEffectLayer(new Sprite(this.sparkMaterial));
        spark.scale.setScalar(SPARK_SIZE);
        spark.visible = false;
        return spark;
      });
      const sparkOffsets = sparks.map(() => new Vector3());
      const bats = Array.from({ length: BAT_COUNT }, () => {
        const bat = onEffectLayer(new Sprite(this.batMaterial));
        bat.scale.setScalar(BAT_SIZE);
        bat.visible = false;
        return bat;
      });
      this.marks.push({
        load,
        stun,
        poison,
        fire,
        fireIcon,
        sparks,
        sparkOffsets,
        bats,
        nextDrop: 0,
      });
      this.object.add(load, stun, ...poison, ...sparks, ...bats);
      this.object.add(...fire, fireIcon);
    }
    return this.marks[index];
  }
}
