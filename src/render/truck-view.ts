import {
  type BufferGeometry,
  Color,
  Group,
  InstancedMesh,
  type Material,
  MathUtils,
  Matrix4,
  Mesh,
  Object3D,
  Quaternion,
  Vector3,
} from "three";

import { DT } from "@/sim/constants";
import { type TruckState, type Vec3 } from "@/sim/types";
import {
  type BladesTuning,
  type TruckTuning,
  type WreckingBallTuning,
} from "@/sim/vehicle/truck";

import { DemolisherRig } from "./demolisher-rig";
import { FIN_PIVOT } from "./frost-geometry";
import { GladiatorRig } from "./gladiator-rig";
import { type GroundLight } from "./ground-light";
import {
  createHadesColdGrilleGeometry,
  createHadesFlameGeometry,
  createHadesGlowGeometry,
  createHadesHeatGeometry,
  HADES_EXHAUST,
  HADES_FLAME_LEAN_RAD,
  HADES_HEAT_STEPS,
} from "./hades-geometry";
import {
  createHornetFlameGeometry,
  HORNET_EXHAUST,
  HORNET_FLAME_TURN_RAD,
} from "./hornet-geometry";
import { HornetRig } from "./hornet-rig";
import { flat } from "./junkburner-geometry";
import { JunkburnerRig } from "./junkburner-rig";
import {
  EFFECT_LAYER,
  HIDDEN_LAYER,
  HIDDEN_ORDER,
  TRUCK_ORDER,
} from "./layers";
import {
  createMammothFlameGeometry,
  MAMMOTH_EXHAUST,
  MAMMOTH_FLAME_TURN_RAD,
} from "./mammoth-geometry";
import { MammothRig } from "./mammoth-rig";
import { MeshBuilder } from "./mesh-builder";
import { NOMAD_FLAME_TURN_RAD, NOMAD_PIPE_ENDS } from "./nomad-geometry";
import { NomadRig } from "./nomad-rig";
import { type PaintAtlas, type Ramps } from "./paint-map";
import {
  createFrostFinGlowGeometry,
  createFrostGlowGeometry,
} from "./power-glow-geometry";
import { ThunderArcs } from "./thunder-arcs";
import { createThunderGlowGeometry } from "./thunder-geometry";
import {
  createBodyGeometry,
  createBrakeLampGeometry,
  createFlameGeometry,
  createStrutGeometry,
  createWheelGeometry,
  wheelCount,
  exhaustX,
  exhaustY,
  exhaustZ,
} from "./truck-geometry";
import { createTones } from "./truck-tones";
import {
  createV8FlameGeometry,
  V8_FLAME_TURN_RAD,
  V8_PIPE_ENDS,
} from "./v8-truck-geometry";
import { V8TruckRig } from "./v8-truck-rig";

const UP = new Vector3(0, 1, 0);
const AXLE_THICKNESS = 0.2;
const SHOCK_THICKNESS = 0.15;
/** The flames change their length in steps, as in a pixel animation. In meters. */
const FLAME_LENGTHS = [1.3, 0.9, 1.6, 1.1];
const TICKS_PER_FLAME = 5;
/** Two axles, and one shock absorber for each wheel. */
const STRUT_COUNT = 6;
/** Nomad has a second shock and a long arm on each rear wheel. */
const NOMAD_STRUT_COUNT = 10;
const NOMAD_SHOCK_THICKNESS = 0.2;
/** Thunder: the share of the frames in which the cells and the coil tips are on while idle. */
const IDLE_GLOW_SHARE = 0.85;
/** Frost: the pulse of the glow while the power is loaded. */
const TICKS_PER_PULSE = 12;
const PULSE_ON_SHARE = 0.65;
/** Frost: the fin grows by this share in Cryo Mode, in steps in this time. */
const FIN_GROWTH = 0.3;
const FIN_GROW_TICKS = 18;
const FIN_GROW_STEPS = 3;
/** Hades: the fire pulses slowly while the truck is idle. */
const TICKS_PER_GLOW = 120;
const GLOW_ON_SHARE = 0.5;
/** Hades, Ignite: the time of each heat step in the telegraph, and the flash at the start of the active time. */
const TICKS_PER_HEAT_STEP = 6;
const FLASH_TICKS = 6;
/** Hades, Ignite: the length of the pipe flames in the flash and in the active time. In meters. */
const FLASH_FLAME_LENGTH = 0.8;
const IGNITE_FLAME_LENGTHS = [0.5, 0.4, 0.6, 0.45];
/** Hades, Ignite: in the last second, the heat goes off and on again after this many ticks (6 Hz). */
/** The white flash after a hit on spikes. */
const FLASH_WHITE_TICKS = 4;
const IGNITE_END_TICKS = 60;
const TICKS_PER_FLICKER = 5;
/** The bright line of a cut from Gladiator: its time, its distance from the center, and its length in m. */
const CUT_TICKS = 9;
const CUT_X = 1.14;
const CUT_LENGTH = 2.6;

const MODEL_HALF_SIZE = { x: 1.1, y: 0.45, z: 2.35 };

/** The `rearGlow` values in `src/data/render.json`. */
export interface RearGlowTuning {
  brakeIntensity: number;
  boostIntensity: number;
  /** The reach of the light in meters. */
  distance: number;
}

/** The shape of a truck. The shared materials come from the renderer. */
export class TruckView {
  readonly object = new Group();
  /** The end of the left exhaust pipe (Hades: of the left side pipes), relative to the chassis. */
  readonly exhaust: Vector3;
  private readonly geometries: BufferGeometry[];
  /** Same order as `TruckState.wheels`. */
  private readonly wheels: Mesh[] = [];
  private readonly struts: InstancedMesh;
  /** The meshes that change their material for a wreck. */
  private readonly painted: Mesh[] = [];
  /** Visible only during the boost. */
  private readonly flames: Object3D;
  /** The parts of `flames` that change their length in the boost. */
  private readonly jets: Object3D[] = [];
  private readonly brakeLamps: Mesh;
  /** Thunder only. */
  private readonly thunderGlow?: Mesh;
  private readonly arcs?: ThunderArcs;
  /** The glow that shows only while the power is loaded: the Frost gills. */
  private readonly loadGlow?: Mesh;
  /** Frost only: the bright fin of Cryo Mode, and the tick in which it started to grow or to shrink. */
  private readonly finGlow?: Mesh;
  private finGrows = false;
  private finTick = -Infinity;

  /** Hades only: the idle glow, the heat parts of Ignite from the nose to the tail, and the dark grille of the cooldown. */
  private readonly hadesGlow?: Mesh;
  private readonly heat: Mesh[] = [];
  private readonly coldGrille?: Mesh;
  /** Hades: true in the active time of Ignite, after the telegraph. The ladle erupts. */
  erupting = false;

  /** The parts that move or glow in the power, and the body parts that move with them. */
  readonly mammoth?: MammothRig;
  readonly junkburner?: JunkburnerRig;
  readonly nomad?: NomadRig;
  readonly demolisher?: DemolisherRig;
  readonly v8Truck?: V8TruckRig;
  readonly hornet?: HornetRig;
  readonly gladiator?: GladiatorRig;
  private readonly dipped: Object3D[] = [];
  /** The truck is white until this tick. */
  /** The color of the body, for the parts that fly off. */
  readonly bodyColor: Color;
  private readonly cutLine: Mesh;
  private cutUntil = -Infinity;
  private flashUntil = -Infinity;

  /** The light of the flames and the brake lamps. The light budget selects which trucks get a real light. */
  readonly rearGlow = { position: new Vector3(), intensity: 0 };

  private readonly target = new Quaternion();
  private readonly from = new Vector3();
  private readonly to = new Vector3();
  private readonly direction = new Vector3();
  private readonly scale = new Vector3();
  private readonly rotation = new Quaternion();
  private readonly matrix = new Matrix4();

  constructor(
    private readonly size: TruckTuning["body"],
    private readonly material: Material,
    private readonly wreckMaterial: Material,
    private readonly frozenMaterial: Material,
    private readonly chilledMaterial: Material,
    glowMaterial: Material,
    hiddenMaterial: Material,
    atlas: PaintAtlas,
    ramps: Ramps,
    private readonly glowTuning: RearGlowTuning,
    private readonly groundLight: GroundLight,
    type: string,
    /**
     * Hades: the active time of Ignite. `powerTicks` above it is the telegraph. Mammoth: the load time of Stampede. Junkburner: the launch time.
     * Nomad: the active time of Hidden Spikes. Bully: the active time of Plow. Hornet: the time of the damage bonus of Sting.
     */
    private readonly activeTicks: number,
    /** Demolisher: the path of the ball. */
    wreckingBall?: WreckingBallTuning,
    blades?: BladesTuning
  ) {
    const body = createBodyGeometry(size, ramps, atlas, type);
    const wheels: BufferGeometry[] = [];
    for (let i = 0; i < wheelCount(type); i++) {
      wheels.push(createWheelGeometry(size, ramps, atlas, type, i));
    }
    const strut = createStrutGeometry(ramps, atlas, type);
    this.bodyColor = new Color(createTones(ramps, type).body[1]);
    const cutLine = new MeshBuilder(atlas);
    cutLine.block({
      x: [-0.06, 0.06],
      y: [-0.08, 0.08],
      z: [-CUT_LENGTH / 2, CUT_LENGTH / 2],
      tones: flat(ramps.bone[0]),
    });
    this.cutLine = this.addGlow(cutLine.build(), glowMaterial);
    this.cutLine.visible = false;
    const hades = type === "hades";
    const mammoth = type === "mammoth";
    const v8 = type === "v8-truck";
    const pipeEnds = v8
      ? V8_PIPE_ENDS
      : type === "nomad"
        ? NOMAD_PIPE_ENDS
        : null;
    const flame = hades
      ? createHadesFlameGeometry(size, ramps, atlas)
      : mammoth
        ? createMammothFlameGeometry(ramps, atlas)
        : type === "hornet"
          ? createHornetFlameGeometry(ramps, atlas)
          : pipeEnds
            ? createV8FlameGeometry(ramps, atlas)
            : createFlameGeometry(size, ramps, atlas, type);
    const lamps = createBrakeLampGeometry(size, ramps, atlas, type);
    this.geometries = [
      body,
      ...wheels,
      strut,
      flame,
      lamps,
      this.cutLine.geometry,
    ];

    const pipeEnd = hades
      ? HADES_EXHAUST
      : mammoth
        ? MAMMOTH_EXHAUST
        : type === "hornet"
          ? HORNET_EXHAUST
          : pipeEnds
            ? pipeEnds[0]
            : null;
    this.exhaust = pipeEnd
      ? new Vector3(
          (pipeEnd[0] * size.halfWidth) / MODEL_HALF_SIZE.x,
          (pipeEnd[1] * size.halfHeight) / MODEL_HALF_SIZE.y,
          (pipeEnd[2] * size.halfLength) / MODEL_HALF_SIZE.z
        )
      : new Vector3(exhaustX(size), exhaustY(size), exhaustZ(size));
    const bodyMesh = new Mesh(body, material);
    this.painted.push(bodyMesh);
    this.object.add(bodyMesh);
    for (let i = 0; i < 4; i++) {
      const mesh = new Mesh(wheels[i % wheels.length], material);
      // Steer first, and then spin around the axle.
      mesh.rotation.order = "YXZ";
      mesh.position.x = i % 2 === 0 ? size.wheelX : -size.wheelX;
      mesh.position.z = i < 2 ? size.wheelZ : -size.wheelZ;
      this.wheels.push(mesh);
      this.painted.push(mesh);
      this.object.add(mesh);
    }
    this.struts = new InstancedMesh(
      strut,
      material,
      type === "nomad" ? NOMAD_STRUT_COUNT : STRUT_COUNT
    );
    this.struts.frustumCulled = false;
    this.painted.push(this.struts);
    this.object.add(this.struts);

    for (const child of this.object.children) {
      child.castShadow = true;
      child.receiveShadow = true;
      child.renderOrder = TRUCK_ORDER;
    }
    const hiddenBody = this.addHiddenCopy(this.object, body, hiddenMaterial);
    for (const mesh of this.wheels) {
      this.addHiddenCopy(mesh, mesh.geometry, hiddenMaterial);
    }

    // After the loop, because lights have no shadow.
    if (mammoth) {
      // Each side pipe has its own flame, because the flames go out to the sides.
      this.flames = new Object3D();
      for (const side of [1, -1]) {
        const jet = new Mesh(flame, glowMaterial);
        jet.layers.set(EFFECT_LAYER);
        jet.position.set(side * this.exhaust.x, this.exhaust.y, this.exhaust.z);
        jet.rotation.y = -side * MAMMOTH_FLAME_TURN_RAD;
        this.jets.push(jet);
        this.flames.add(jet);
      }
    } else if (type === "hornet") {
      // The flames go up a little. The group keeps the pitch of the body apart from this angle.
      this.flames = new Object3D();
      const jet = new Mesh(flame, glowMaterial);
      jet.layers.set(EFFECT_LAYER);
      jet.position.set(0, this.exhaust.y, this.exhaust.z);
      jet.rotation.x = HORNET_FLAME_TURN_RAD;
      this.jets.push(jet);
      this.flames.add(jet);
    } else if (pipeEnds) {
      // Each pipe has its own flame. The pipes of Bully go out to the sides, and the pipes of Nomad go up.
      this.flames = new Object3D();
      for (const [x, y, z] of pipeEnds) {
        for (const side of [1, -1]) {
          const jet = new Mesh(flame, glowMaterial);
          jet.layers.set(EFFECT_LAYER);
          jet.position.set(
            (side * x * size.halfWidth) / MODEL_HALF_SIZE.x,
            (y * size.halfHeight) / MODEL_HALF_SIZE.y,
            (z * size.halfLength) / MODEL_HALF_SIZE.z
          );
          if (v8) jet.rotation.y = -side * V8_FLAME_TURN_RAD;
          else jet.rotation.x = NOMAD_FLAME_TURN_RAD;
          this.jets.push(jet);
          this.flames.add(jet);
        }
      }
    } else {
      this.flames = new Mesh(flame, glowMaterial);
      this.flames.position.z = this.exhaust.z;
      this.jets.push(this.flames);
    }
    if (hades) {
      // The flames go up from the side pipes, and lean back.
      this.flames.position.y = this.exhaust.y;
      this.flames.rotation.x = Math.PI / 2 - HADES_FLAME_LEAN_RAD;
    }
    this.brakeLamps = new Mesh(lamps, glowMaterial);
    this.flames.layers.set(EFFECT_LAYER);
    this.brakeLamps.layers.set(EFFECT_LAYER);
    this.object.add(this.flames, this.brakeLamps);

    if (type === "thunder") {
      const glow = createThunderGlowGeometry(size, ramps, atlas);
      this.geometries.push(glow);
      this.thunderGlow = new Mesh(glow, glowMaterial);
      this.arcs = new ThunderArcs(size, ramps);
      this.thunderGlow.layers.set(EFFECT_LAYER);
      this.object.add(this.thunderGlow, this.arcs.object);
    }

    if (hades) {
      const glow = createHadesGlowGeometry(size, ramps, atlas);
      this.geometries.push(glow);
      this.hadesGlow = this.addGlow(glow, glowMaterial);
      for (let step = 0; step < HADES_HEAT_STEPS; step++) {
        const heat = createHadesHeatGeometry(size, ramps, atlas, step);
        this.geometries.push(heat);
        this.heat.push(this.addGlow(heat, glowMaterial));
      }
      const cold = createHadesColdGrilleGeometry(size, ramps, atlas);
      this.geometries.push(cold);
      this.coldGrille = this.addGlow(cold, glowMaterial);
    }
    if (type === "mammoth") {
      const rig = new MammothRig(
        size,
        ramps,
        atlas,
        material,
        glowMaterial,
        activeTicks
      );
      this.mammoth = rig;
      for (const mesh of rig.painted) {
        this.addHiddenCopy(mesh, mesh.geometry, hiddenMaterial);
      }
      this.painted.push(...rig.painted);
      this.object.add(rig.object);
      this.dipped.push(
        bodyMesh,
        hiddenBody,
        this.flames,
        this.brakeLamps,
        rig.object
      );
    }
    if (type === "junkburner") {
      const rig = new JunkburnerRig(
        size,
        ramps,
        atlas,
        material,
        glowMaterial,
        activeTicks
      );
      this.junkburner = rig;
      for (const mesh of rig.painted) {
        this.addHiddenCopy(mesh, mesh.geometry, hiddenMaterial);
      }
      this.painted.push(...rig.painted);
      this.object.add(rig.object);
      this.dipped.push(bodyMesh, hiddenBody, this.brakeLamps, rig.object);
    }
    if (type === "nomad") {
      const rig = new NomadRig(
        size,
        ramps,
        atlas,
        material,
        glowMaterial,
        activeTicks
      );
      this.nomad = rig;
      for (const mesh of rig.painted) {
        this.addHiddenCopy(mesh, mesh.geometry, hiddenMaterial);
      }
      this.painted.push(...rig.painted);
      this.object.add(rig.object);
    }
    if (wreckingBall) {
      const rig = new DemolisherRig(size, ramps, atlas, material, wreckingBall);
      this.demolisher = rig;
      for (const mesh of rig.painted) {
        this.addHiddenCopy(mesh, mesh.geometry, hiddenMaterial);
      }
      this.painted.push(...rig.painted);
      this.object.add(rig.object);
      this.dipped.push(bodyMesh, hiddenBody, this.flames, this.brakeLamps);
    }
    if (blades) {
      const rig = new GladiatorRig(size, ramps, atlas, material, blades);
      this.gladiator = rig;
      for (const mesh of rig.painted) {
        this.addHiddenCopy(mesh, mesh.geometry, hiddenMaterial);
      }
      this.painted.push(...rig.painted);
      this.object.add(rig.object);
    }
    if (v8) {
      const rig = new V8TruckRig(
        size,
        ramps,
        atlas,
        material,
        glowMaterial,
        this.flames,
        this.jets,
        activeTicks
      );
      this.v8Truck = rig;
      for (const mesh of rig.painted) {
        this.addHiddenCopy(mesh, mesh.geometry, hiddenMaterial);
      }
      this.painted.push(...rig.painted);
      this.object.add(rig.object);
      this.dipped.push(
        bodyMesh,
        hiddenBody,
        this.flames,
        this.brakeLamps,
        rig.object
      );
    }
    if (type === "hornet") {
      this.hornet = new HornetRig(activeTicks);
      this.dipped.push(bodyMesh, hiddenBody, this.flames, this.brakeLamps);
    }
    if (type === "frost") {
      const fin = createFrostFinGlowGeometry(size, ramps, atlas);
      this.geometries.push(fin);
      this.finGlow = this.addGlow(fin, glowMaterial);
      this.finGlow.position.set(
        0,
        (FIN_PIVOT[0] * size.halfHeight) / MODEL_HALF_SIZE.y,
        (FIN_PIVOT[1] * size.halfLength) / MODEL_HALF_SIZE.z
      );
      const loadGlow = createFrostGlowGeometry(size, ramps, atlas);
      this.geometries.push(loadGlow);
      this.loadGlow = this.addGlow(loadGlow, glowMaterial);
    }
  }

  /** Writes a point of the model (in meters, before the scale) in world space to `out`. No allocation. */
  toWorld(x: number, y: number, z: number, out: Vector3): Vector3 {
    const { size, object } = this;
    return out
      .set(
        (x * size.halfWidth) / MODEL_HALF_SIZE.x,
        (y * size.halfHeight) / MODEL_HALF_SIZE.y,
        (z * size.halfLength) / MODEL_HALF_SIZE.z
      )
      .applyQuaternion(object.quaternion)
      .add(object.position);
  }

  /** Writes a direction of the model in world space to `out`. No allocation. */
  toWorldDirection(x: number, y: number, z: number, out: Vector3): Vector3 {
    return out.set(x, y, z).applyQuaternion(this.object.quaternion);
  }

  /** The truck is white for a moment. */
  flash(tick: number): void {
    this.flashUntil = tick + FLASH_WHITE_TICKS;
  }

  /** A blade cuts the side of the truck that is nearer to `pos`. */
  cut(pos: Readonly<Vec3>, tick: number): void {
    const { cutLine } = this;
    cutLine.position.set(pos.x, pos.y, pos.z);
    this.object.worldToLocal(cutLine.position);
    const side = cutLine.position.x >= 0 ? 1 : -1;
    cutLine.position.set(side * CUT_X, 0.4, 0);
    this.cutUntil = tick + CUT_TICKS;
  }

  /** The body and the wheels, for flat copies of the truck. */
  get shape(): readonly Mesh[] {
    return this.painted.filter((mesh) => mesh !== this.struts);
  }

  private addGlow(geometry: BufferGeometry, material: Material): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.layers.set(EFFECT_LAYER);
    this.object.add(mesh);
    return mesh;
  }

  /** Shows the truck between two ticks. */
  update(
    prev: Readonly<TruckState>,
    curr: Readonly<TruckState>,
    alpha: number,
    tick: number
  ): void {
    const { object, target } = this;
    object.position.set(
      MathUtils.lerp(prev.pos.x, curr.pos.x, alpha),
      MathUtils.lerp(prev.pos.y, curr.pos.y, alpha),
      MathUtils.lerp(prev.pos.z, curr.pos.z, alpha)
    );
    target.set(curr.rot.x, curr.rot.y, curr.rot.z, curr.rot.w);
    object.quaternion
      .set(prev.rot.x, prev.rot.y, prev.rot.z, prev.rot.w)
      .slerp(target, alpha);

    for (let i = 0; i < this.wheels.length; i++) {
      const from = prev.wheels[i];
      const to = curr.wheels[i];
      const { position, rotation } = this.wheels[i];
      position.y =
        this.size.wheelY -
        MathUtils.lerp(from.suspensionLength, to.suspensionLength, alpha);
      rotation.y = MathUtils.lerp(from.steerRad, to.steerRad, alpha);
      rotation.x = MathUtils.lerp(from.spinRad, to.spinRad, alpha);
    }
    this.updateStruts();
    const wreck = curr.hp === 0;
    const paint = wreck
      ? this.wreckMaterial
      : curr.frozenTicks > 0 || tick < this.flashUntil
        ? this.frozenMaterial
        : curr.chillTicks > 0 || curr.slowTicks > 0
          ? this.chilledMaterial
          : this.material;
    for (const mesh of this.painted) mesh.material = paint;
    this.updateLights(curr, tick);
    const loaded = curr.powerTicks > 0 && !wreck;
    this.updateJunkburner(curr, wreck, tick);
    this.gladiator?.update(curr, wreck, alpha, tick);
    this.cutLine.visible = tick < this.cutUntil;
    this.updateGroundLight(curr.boostActive && !wreck, loaded, tick);
    this.updateThunder(loaded, wreck, tick);
    this.updateLoadGlow(loaded, tick);
    this.updateFin(loaded, wreck, tick);
    this.updateHades(curr, loaded, wreck, tick);
    this.updateMammoth(curr.powerTicks, wreck, tick);
    this.nomad?.update(curr, wreck, tick);
    this.updateDemolisher(curr, wreck, alpha, tick);
    this.updateV8Truck(curr.powerTicks, wreck, tick);
    this.updateHornet(curr.powerTicks, wreck, tick);
  }

  /** The body tilts in the charge and at the launch, and it is longer for a moment. The wheels stay on the floor. */
  private updateJunkburner(
    curr: Readonly<TruckState>,
    wreck: boolean,
    tick: number
  ): void {
    const { junkburner, dipped } = this;
    if (!junkburner) return;
    junkburner.update(curr, wreck, tick);
    for (const part of dipped) {
      part.rotation.x = junkburner.pitch;
      part.scale.z = junkburner.stretch;
    }
  }

  /** The body leans away from the ball. The wheels stay on the floor. */
  private updateDemolisher(
    curr: Readonly<TruckState>,
    wreck: boolean,
    alpha: number,
    tick: number
  ): void {
    const { demolisher, dipped } = this;
    if (!demolisher) return;
    demolisher.update(curr, this.object.quaternion, wreck, alpha, tick);
    for (const part of dipped) {
      part.rotation.x = demolisher.pitch;
      part.rotation.z = demolisher.roll;
    }
  }

  /** The rear goes down in Plow, and the engine rocks the body. The wheels stay on the floor. */
  private updateV8Truck(
    powerTicks: number,
    wreck: boolean,
    tick: number
  ): void {
    const { v8Truck, dipped } = this;
    if (!v8Truck) return;
    v8Truck.update(powerTicks, wreck, tick);
    for (const part of dipped) {
      part.rotation.x = v8Truck.pitch;
      part.rotation.z = v8Truck.roll;
    }
  }

  /** The front goes up at the dash. The wheels stay on the floor. */
  private updateHornet(powerTicks: number, wreck: boolean, tick: number): void {
    const { hornet, dipped } = this;
    if (!hornet) return;
    hornet.update(powerTicks, wreck, tick);
    for (const part of dipped) part.rotation.x = hornet.pitch;
  }

  /** The body goes down a little at each stomp. The wheels stay on the floor. */
  private updateMammoth(
    powerTicks: number,
    wreck: boolean,
    tick: number
  ): void {
    const { mammoth, dipped } = this;
    if (!mammoth) return;
    mammoth.update(powerTicks, wreck, tick);
    for (const part of dipped) part.position.y = mammoth.dip;
  }

  /**
   * Idle: the fire pulses. Telegraph: the parts heat up from the nose to the tail. Active: all parts are hot, and flames
   * come from the side pipes. In the last second both flicker. Cooldown: the grille is dark.
   */
  private updateHades(
    curr: Readonly<TruckState>,
    loaded: boolean,
    wreck: boolean,
    tick: number
  ): void {
    const { hadesGlow, coldGrille, heat, flames, activeTicks } = this;
    if (!hadesGlow || !coldGrille) return;
    const { powerTicks } = curr;
    const cooling = !loaded && curr.powerCooldownTicks > 0;
    coldGrille.visible = cooling || wreck;
    hadesGlow.visible =
      !wreck &&
      !cooling &&
      (loaded || (tick % TICKS_PER_GLOW) / TICKS_PER_GLOW < GLOW_ON_SHARE);

    const wait = Math.max(0, powerTicks - activeTicks);
    this.erupting = loaded && wait === 0;
    const steps = heat.length - Math.floor(wait / TICKS_PER_HEAT_STEP);
    const on =
      loaded &&
      (powerTicks > IGNITE_END_TICKS ||
        Math.floor(powerTicks / TICKS_PER_FLICKER) % 2 === 0);
    for (let i = 0; i < heat.length; i++) heat[i].visible = on && i < steps;

    // The boost flames are longer, so they win.
    if (curr.boostActive || !on || wait > 0) return;
    const flash = powerTicks > activeTicks - FLASH_TICKS;
    const step = Math.floor(tick / TICKS_PER_FLAME) % FLAME_LENGTHS.length;
    flames.visible = true;
    flames.scale.z = flash ? FLASH_FLAME_LENGTH : IGNITE_FLAME_LENGTHS[step];
  }

  /** Frost: the loaded glow pulses in steps. */
  private updateLoadGlow(loaded: boolean, tick: number): void {
    const { loadGlow } = this;
    if (!loadGlow) return;
    loadGlow.visible =
      loaded && (tick % TICKS_PER_PULSE) / TICKS_PER_PULSE < PULSE_ON_SHARE;
  }

  /** Frost: the bright fin grows out of the ice fin at the start of Cryo Mode, and goes back at the end. */
  private updateFin(loaded: boolean, wreck: boolean, tick: number): void {
    const { finGlow } = this;
    if (!finGlow) return;
    if (loaded !== this.finGrows) {
      this.finGrows = loaded;
      this.finTick = tick;
    }
    const age = Math.min(1, (tick - this.finTick) / FIN_GROW_TICKS);
    const share =
      Math.ceil((loaded ? age : 1 - age) * FIN_GROW_STEPS) / FIN_GROW_STEPS;
    finGlow.visible = !wreck && share > 0;
    finGlow.scale.setScalar(1 + FIN_GROWTH * share);
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    this.mammoth?.dispose();
    this.junkburner?.dispose();
    this.nomad?.dispose();
    this.demolisher?.dispose();
    this.gladiator?.dispose();
    this.v8Truck?.dispose();
    this.struts.dispose();
    this.groundLight.dispose();
    this.arcs?.dispose();
  }

  private updateLights(
    { boostActive, brakeLights }: Readonly<TruckState>,
    tick: number
  ): void {
    const { flames, jets, brakeLamps, rearGlow, glowTuning, object, size } =
      this;
    const step = Math.floor(tick / TICKS_PER_FLAME) % FLAME_LENGTHS.length;
    flames.visible = boostActive;
    for (const jet of jets) jet.scale.z = FLAME_LENGTHS[step];
    brakeLamps.visible = brakeLights;

    rearGlow.position
      .set(0, 0.3, exhaustZ(size) - 0.7)
      .applyQuaternion(object.quaternion)
      .add(object.position);
    rearGlow.intensity = Math.max(
      boostActive ? glowTuning.boostIntensity * FLAME_LENGTHS[step] : 0,
      brakeLights ? glowTuning.brakeIntensity : 0
    );
  }

  private addHiddenCopy(
    parent: Object3D,
    geometry: BufferGeometry,
    material: Material
  ): Mesh {
    const copy = new Mesh(geometry, material);
    copy.layers.set(HIDDEN_LAYER);
    copy.renderOrder = HIDDEN_ORDER;
    parent.add(copy);
    return copy;
  }

  private updateGroundLight(
    boostActive: boolean,
    loaded: boolean,
    tick: number
  ): void {
    const { object, wheels, size } = this;
    const height = object.position.y + wheels[2].position.y - size.wheelRadius;
    this.groundLight.update(object, height, boostActive, loaded, tick * DT);
  }

  /** Idle: the cells and the coil tips flicker. Loaded: they stay on, and arcs jump between the coils and to the ram. */
  private updateThunder(loaded: boolean, wreck: boolean, tick: number): void {
    const { thunderGlow, arcs } = this;
    if (!thunderGlow || !arcs) return;
    // AIDEV-NOTE: Visual randomness only, so `Math.random` is correct here.
    thunderGlow.visible = !wreck && (loaded || Math.random() < IDLE_GLOW_SHARE);
    arcs.update(loaded, tick);
  }

  private updateStruts(): void {
    const { wheels, from, to, size } = this;
    for (let axle = 0; axle < 2; axle++) {
      from.copy(wheels[axle * 2].position);
      to.copy(wheels[axle * 2 + 1].position);
      this.setStrut(axle, AXLE_THICKNESS);
    }
    for (let i = 0; i < wheels.length; i++) {
      const { x, y, z } = wheels[i].position;
      from.set(x * 0.45, size.halfHeight * 0.5, z * 0.8);
      to.set(x * 0.62, y, z);
      this.setStrut(2 + i, SHOCK_THICKNESS);
    }
    for (let i = 2; this.nomad && i < wheels.length; i++) {
      const { x, y, z } = wheels[i].position;
      from.set(x * 0.5, size.halfHeight * 1.2, -size.halfLength - 0.14);
      to.set(x * 0.5, y, z - 0.1);
      this.setStrut(2 + i * 2, NOMAD_SHOCK_THICKNESS);
      from.set(x * 0.5, -size.halfHeight * 0.6, -size.halfLength * 0.1);
      this.setStrut(3 + i * 2, NOMAD_SHOCK_THICKNESS);
    }
    this.struts.instanceMatrix.needsUpdate = true;
  }

  /** Stretches a strut between `from` and `to`. */
  private setStrut(index: number, thickness: number): void {
    const { from, to, direction } = this;
    direction.subVectors(to, from);
    const length = direction.length();
    this.rotation.setFromUnitVectors(UP, direction.divideScalar(length));
    this.scale.set(thickness, length, thickness);
    this.matrix.compose(from, this.rotation, this.scale);
    this.struts.setMatrixAt(index, this.matrix);
  }
}
