import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  type Material,
  MathUtils,
  Matrix4,
  Mesh,
  type Object3D,
  Quaternion,
  Vector3,
} from "three";

import { DT } from "@/sim/constants";
import { type TruckState } from "@/sim/types";
import { type TruckTuning } from "@/sim/vehicle/truck";

import {
  CAPE_FRAMES,
  createDraculaCapeGeometry,
  createDraculaGlowGeometry,
} from "./dracula-geometry";
import { FIN_PIVOT } from "./frost-geometry";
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
  EFFECT_LAYER,
  HIDDEN_LAYER,
  HIDDEN_ORDER,
  TRUCK_ORDER,
} from "./layers";
import { MammothRig } from "./mammoth-rig";
import { type PaintAtlas, type Ramps } from "./paint-map";
import {
  createAntennaFlashGeometry,
  createFangGlowGeometry,
  createFrostFinGlowGeometry,
  createFrostGlowGeometry,
  createServerLedGeometry,
} from "./power-glow-geometry";
import { createThunderGlowGeometry } from "./thunder-geometry";
import {
  BEACON_POSITION,
  createToxicBeaconGeometry,
  createToxicGlowGeometry,
} from "./toxic-geometry";
import {
  createBodyGeometry,
  createBrakeLampGeometry,
  createFlameGeometry,
  createStrutGeometry,
  createWheelGeometry,
  exhaustX,
  exhaustY,
  exhaustZ,
} from "./truck-geometry";

const UP = new Vector3(0, 1, 0);
const AXLE_THICKNESS = 0.2;
const SHOCK_THICKNESS = 0.15;
/** The flames change their length in steps, as in a pixel animation. In meters. */
const FLAME_LENGTHS = [1.3, 0.9, 1.6, 1.1];
const TICKS_PER_FLAME = 5;
/** Two axles, and one shock absorber for each wheel. */
const STRUT_COUNT = 6;
/** Thunder: the share of the frames in which the cells and the coil tips are on while idle. */
const IDLE_GLOW_SHARE = 0.85;
/** Dracula: the cape shows the next flutter frame after this many ticks. */
const TICKS_PER_CAPE_FRAME = 8;
/** Dracula: the throat and the eyes pulse like a slow heart beat. On for this share of each beat. */
const TICKS_PER_BEAT = 50;
const BEAT_ON_SHARE = 0.7;
/** Toxic: the bubbles and the mist change after this many ticks. The beacon turns one eighth in that time. */
const TICKS_PER_BUBBLE = 10;
const BUBBLE_ON_SHARE = 0.6;
/** In Venom Strike the tanks boil, so the glow is on more. */
const ACTIVE_BUBBLE_ON_SHARE = 0.9;
/** Thunder: the arcs from each coil tip to the ram, relative to the chassis. In meters, before the scale. */
const ARC_SEGMENTS = 7;
const ARC_FROM = [0.55, 1.75, -1.0] as const;
const ARC_TO = [1.0, 0.15, 2.76] as const;
/** The arcs jump in steps of this size, as in a pixel animation. */
const ARC_STEP = 0.14;
const ARC_JITTER = 3;
/** The arcs are relative to the model chassis of `mesh-builder.ts`. */
/** Cyberpunk: the LED blink while the EMP charges and when it is ready, and the time in which the LEDs go dark. */
const TICKS_PER_FAST_BLINK = 3;
const TICKS_PER_SLOW_BLINK = 40;
const SPENT_TICKS = 60;
const SERVER_UNIT_COUNT = 4;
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
const IGNITE_END_TICKS = 60;
const TICKS_PER_FLICKER = 5;
const MODEL_HALF_SIZE = { x: 1.1, y: 0.45, z: 2.35 };

const jitter = (): number =>
  Math.round((Math.random() * 2 - 1) * ARC_JITTER) * ARC_STEP;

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
  private readonly flames: Mesh;
  private readonly brakeLamps: Mesh;
  /** Thunder only. */
  private readonly thunderGlow?: Mesh;
  private readonly arcs?: LineSegments;
  private readonly arcMaterial?: LineBasicMaterial;
  /** Dracula only. */
  private readonly draculaGlow?: Mesh;
  private readonly cape?: Mesh;
  private readonly capeFrames: BufferGeometry[] = [];
  /** Toxic only. */
  private readonly toxicGlow?: Mesh;
  private readonly beacon?: Mesh;
  /** The light of the flames and the brake lamps. The light budget selects which trucks get a real light. */
  /** Cyberpunk: the LEDs of each server unit, and the antenna flash. */
  private readonly leds: Mesh[] = [];
  private readonly antenna?: Mesh;
  /** Cyberpunk: the tick of the last EMP release, for the spent phase. */
  private releaseTick = -SPENT_TICKS;
  private wasLoaded = false;
  /** The glow that shows only while the power is loaded: the Frost gills, the Dracula fangs. */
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

  /** Mammoth only: the parts that move or glow in Stampede, and the body parts that go down at a stomp. */
  readonly mammoth?: MammothRig;
  private readonly dipped: Object3D[] = [];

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
    /** Hades: the active time of Ignite. `powerTicks` above it is the telegraph. Mammoth: the load time of Stampede. */
    private readonly activeTicks: number
  ) {
    const body = createBodyGeometry(size, ramps, atlas, type);
    const wheel = createWheelGeometry(size, ramps, atlas, type);
    const strut = createStrutGeometry(ramps, atlas);
    const hades = type === "hades";
    const flame = hades
      ? createHadesFlameGeometry(size, ramps, atlas)
      : createFlameGeometry(size, ramps, atlas);
    const lamps = createBrakeLampGeometry(size, ramps, atlas, type);
    this.geometries = [body, wheel, strut, flame, lamps];

    this.exhaust = hades
      ? new Vector3(
          (HADES_EXHAUST[0] * size.halfWidth) / MODEL_HALF_SIZE.x,
          (HADES_EXHAUST[1] * size.halfHeight) / MODEL_HALF_SIZE.y,
          (HADES_EXHAUST[2] * size.halfLength) / MODEL_HALF_SIZE.z
        )
      : new Vector3(exhaustX(size), exhaustY(size), exhaustZ(size));
    const bodyMesh = new Mesh(body, material);
    this.painted.push(bodyMesh);
    this.object.add(bodyMesh);
    for (let i = 0; i < 4; i++) {
      const mesh = new Mesh(wheel, material);
      // Steer first, and then spin around the axle.
      mesh.rotation.order = "YXZ";
      mesh.position.x = i % 2 === 0 ? size.wheelX : -size.wheelX;
      mesh.position.z = i < 2 ? size.wheelZ : -size.wheelZ;
      this.wheels.push(mesh);
      this.painted.push(mesh);
      this.object.add(mesh);
    }
    this.struts = new InstancedMesh(strut, material, STRUT_COUNT);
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
      this.addHiddenCopy(mesh, wheel, hiddenMaterial);
    }

    // After the loop, because lights have no shadow.
    this.flames = new Mesh(flame, glowMaterial);
    this.flames.position.z = this.exhaust.z;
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
      const arcs = new BufferGeometry();
      arcs.setAttribute(
        "position",
        new Float32BufferAttribute(new Float32Array(ARC_SEGMENTS * 4 * 3), 3)
      );
      this.geometries.push(glow, arcs);
      this.thunderGlow = new Mesh(glow, glowMaterial);
      this.arcMaterial = new LineBasicMaterial({ color: ramps.volt[1] });
      this.arcs = new LineSegments(arcs, this.arcMaterial);
      this.arcs.frustumCulled = false;
      this.thunderGlow.layers.set(EFFECT_LAYER);
      this.arcs.layers.set(EFFECT_LAYER);
      this.object.add(this.thunderGlow, this.arcs);
    }

    if (type === "dracula") {
      const glow = createDraculaGlowGeometry(size, ramps, atlas);
      for (let frame = 0; frame < CAPE_FRAMES; frame++) {
        this.capeFrames.push(
          createDraculaCapeGeometry(size, ramps, atlas, frame)
        );
      }
      this.geometries.push(glow, ...this.capeFrames);
      this.draculaGlow = new Mesh(glow, glowMaterial);
      this.draculaGlow.layers.set(EFFECT_LAYER);
      this.cape = new Mesh(this.capeFrames[0], material);
      this.cape.castShadow = true;
      this.cape.renderOrder = TRUCK_ORDER;
      this.painted.push(this.cape);
      this.object.add(this.draculaGlow, this.cape);
    }

    if (type === "toxic") {
      const glow = createToxicGlowGeometry(size, ramps, atlas);
      const beacon = createToxicBeaconGeometry(size, ramps, atlas);
      this.geometries.push(glow, beacon);
      this.toxicGlow = new Mesh(glow, glowMaterial);
      this.beacon = new Mesh(beacon, glowMaterial);
      this.beacon.position.set(
        (BEACON_POSITION[0] * size.halfWidth) / MODEL_HALF_SIZE.x,
        (BEACON_POSITION[1] * size.halfHeight) / MODEL_HALF_SIZE.y,
        (BEACON_POSITION[2] * size.halfLength) / MODEL_HALF_SIZE.z
      );
      this.toxicGlow.layers.set(EFFECT_LAYER);
      this.beacon.layers.set(EFFECT_LAYER);
      this.object.add(this.toxicGlow, this.beacon);
    }

    if (type === "default") {
      for (let unit = 0; unit < SERVER_UNIT_COUNT; unit++) {
        const led = createServerLedGeometry(size, ramps, atlas, unit);
        this.geometries.push(led);
        this.leds.push(this.addGlow(led, glowMaterial));
      }
      const flash = createAntennaFlashGeometry(size, ramps, atlas);
      this.geometries.push(flash);
      this.antenna = this.addGlow(flash, glowMaterial);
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
    if (type === "frost") {
      const fin = createFrostFinGlowGeometry(size, ramps, atlas);
      this.geometries.push(fin);
      this.finGlow = this.addGlow(fin, glowMaterial);
      this.finGlow.position.set(
        0,
        (FIN_PIVOT[0] * size.halfHeight) / MODEL_HALF_SIZE.y,
        (FIN_PIVOT[1] * size.halfLength) / MODEL_HALF_SIZE.z
      );
    }
    const loadGlow =
      type === "frost"
        ? createFrostGlowGeometry(size, ramps, atlas)
        : type === "dracula"
          ? createFangGlowGeometry(size, ramps, atlas)
          : undefined;
    if (loadGlow) {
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
      : curr.frozenTicks > 0
        ? this.frozenMaterial
        : curr.chillTicks > 0 || curr.slowTicks > 0
          ? this.chilledMaterial
          : this.material;
    for (const mesh of this.painted) mesh.material = paint;
    this.updateLights(curr, tick);
    const loaded = curr.powerTicks > 0 && !wreck;
    this.updateGroundLight(curr.boostActive && !wreck, loaded, tick);
    this.updateThunder(loaded, wreck);
    this.updateDracula(wreck, tick);
    this.updateToxic(wreck, loaded, tick);
    this.updateServer(curr, loaded, wreck, tick);
    this.updateLoadGlow(curr.type, loaded, tick);
    this.updateFin(loaded, wreck, tick);
    this.updateHades(curr, loaded, wreck, tick);
    this.updateMammoth(curr.powerTicks, wreck, tick);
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

  /**
   * Cyberpunk: while the EMP charges, the LEDs blink fast and the antenna flashes. After the pulse the LEDs go dark one
   * by one. When the EMP is ready, the LEDs blink slowly. In the cooldown they stay on.
   */
  private updateServer(
    curr: Readonly<TruckState>,
    loaded: boolean,
    wreck: boolean,
    tick: number
  ): void {
    const { leds, antenna } = this;
    if (!antenna) return;
    if (this.wasLoaded && !loaded && !wreck) this.releaseTick = tick;
    this.wasLoaded = loaded;
    const spent = tick - this.releaseTick;
    const fast = Math.floor(tick / TICKS_PER_FAST_BLINK) % 2 === 0;
    antenna.visible = loaded && fast;
    for (let i = 0; i < leds.length; i++) {
      let on: boolean;
      if (wreck) on = false;
      else if (loaded)
        on = (Math.floor(tick / TICKS_PER_FAST_BLINK) + i) % 2 === 0;
      else if (spent < SPENT_TICKS)
        on = spent < ((leds.length - 1 - i) * SPENT_TICKS) / leds.length;
      else if (curr.powerCooldownTicks === 0)
        on = (tick % TICKS_PER_SLOW_BLINK) / TICKS_PER_SLOW_BLINK < 0.5;
      else on = true;
      leds[i].visible = on;
    }
  }

  /** Frost and Dracula: the loaded glow pulses in steps. Dracula keeps it on. */
  private updateLoadGlow(type: string, loaded: boolean, tick: number): void {
    const { loadGlow, draculaGlow } = this;
    if (draculaGlow && loaded) draculaGlow.visible = true;
    if (!loadGlow) return;
    loadGlow.visible =
      loaded &&
      (type === "dracula" ||
        (tick % TICKS_PER_PULSE) / TICKS_PER_PULSE < PULSE_ON_SHARE);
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
    this.struts.dispose();
    this.groundLight.dispose();
    this.arcMaterial?.dispose();
  }

  private updateLights(
    { boostActive, brakeLights }: Readonly<TruckState>,
    tick: number
  ): void {
    const { flames, brakeLamps, rearGlow, glowTuning, object, size } = this;
    const step = Math.floor(tick / TICKS_PER_FLAME) % FLAME_LENGTHS.length;
    flames.visible = boostActive;
    flames.scale.z = FLAME_LENGTHS[step];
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

  /** Idle: the cells and the coil tips flicker. Loaded: they stay on, and stepped arcs jump to the ram. */
  private updateThunder(loaded: boolean, wreck: boolean): void {
    const { thunderGlow, arcs, size } = this;
    if (!thunderGlow || !arcs) return;
    // AIDEV-NOTE: Visual randomness only, so `Math.random` is correct here.
    thunderGlow.visible = !wreck && (loaded || Math.random() < IDLE_GLOW_SHARE);
    arcs.visible = loaded && Math.random() < 0.8;
    if (!arcs.visible) return;
    const sx = size.halfWidth / MODEL_HALF_SIZE.x;
    const sy = size.halfHeight / MODEL_HALF_SIZE.y;
    const sz = size.halfLength / MODEL_HALF_SIZE.z;
    const position = arcs.geometry.getAttribute("position");
    let vertex = 0;
    for (let side = 1; side >= -1; side -= 2) {
      let x = ARC_FROM[0] * side * sx;
      let y = ARC_FROM[1] * sy;
      let z = ARC_FROM[2] * sz;
      for (let i = 1; i <= ARC_SEGMENTS; i++) {
        const share = i / ARC_SEGMENTS;
        const end = i === ARC_SEGMENTS;
        const nx =
          MathUtils.lerp(ARC_FROM[0], ARC_TO[0], share) * side * sx +
          (end ? 0 : jitter());
        const ny =
          MathUtils.lerp(ARC_FROM[1], ARC_TO[1], share) * sy +
          (end ? 0 : jitter());
        const nz = MathUtils.lerp(ARC_FROM[2], ARC_TO[2], share) * sz;
        position.setXYZ(vertex++, x, y, z);
        position.setXYZ(vertex++, nx, ny, nz);
        x = nx;
        y = ny;
        z = nz;
      }
    }
    position.needsUpdate = true;
  }

  /** Idle: the cape flutters in steps, and the throat and the eyes pulse. A wreck keeps the cape still and dark. */
  private updateDracula(wreck: boolean, tick: number): void {
    const { draculaGlow, cape, capeFrames } = this;
    if (!draculaGlow || !cape) return;
    draculaGlow.visible =
      !wreck && (tick % TICKS_PER_BEAT) / TICKS_PER_BEAT < BEAT_ON_SHARE;
    const frame = wreck
      ? 0
      : Math.floor(tick / TICKS_PER_CAPE_FRAME) % capeFrames.length;
    cape.geometry = capeFrames[frame];
  }

  /**
   * Idle: the bubbles and the mist come and go in steps, and the beacon turns in steps. A wreck stops both. In Venom
   * Strike the tanks boil: the glow stays on and flickers off only for short steps.
   */
  private updateToxic(wreck: boolean, active: boolean, tick: number): void {
    const { toxicGlow, beacon } = this;
    if (!toxicGlow || !beacon) return;
    const step = Math.floor(tick / TICKS_PER_BUBBLE);
    // AIDEV-NOTE: Visual randomness only, so `Math.random` is correct here.
    if (tick % TICKS_PER_BUBBLE === 0) {
      const share = active ? ACTIVE_BUBBLE_ON_SHARE : BUBBLE_ON_SHARE;
      toxicGlow.visible = !wreck && Math.random() < share;
    }
    beacon.visible = !wreck;
    beacon.rotation.y = (step % 8) * (Math.PI / 4);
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
