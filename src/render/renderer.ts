import {
  AmbientLight,
  BasicShadowMap,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  type Material,
  MeshBasicMaterial,
  type MeshToonMaterial,
  type Object3D,
  Scene,
  type Texture,
  UnsignedByteType,
  Vector3,
  WebGLRenderer,
} from "three";

import truckPaint from "@/data/truck-paint/default.json";
import demolisherPaint from "@/data/truck-paint/demolisher.json";
import frostPaint from "@/data/truck-paint/frost.json";
import hadesPaint from "@/data/truck-paint/hades.json";
import hornetPaint from "@/data/truck-paint/hornet.json";
import junkburnerPaint from "@/data/truck-paint/junkburner.json";
import mammothPaint from "@/data/truck-paint/mammoth.json";
import nomadPaint from "@/data/truck-paint/nomad.json";
import thunderPaint from "@/data/truck-paint/thunder.json";
import v8TruckPaint from "@/data/truck-paint/v8-truck.json";
import { type ArenaData } from "@/sim/arena";
import { DT } from "@/sim/constants";
import {
  type EntityId,
  type PowerId,
  type PowerupKind,
  type SimState,
  type Vec3,
} from "@/sim/types";
import {
  type TruckTuning,
  type BladesTuning,
  type WreckingBallTuning,
} from "@/sim/vehicle/truck";

import { ArenaView, type StructureColors } from "./arena-view";
import { ART_BORDER, ART_H, ART_W, integerScale } from "./art-resolution";
import { BarrelsView } from "./barrels-view";
import { DashCopies } from "./dash-copies";
import { ExhaustSmoke, type SmokeTuning } from "./exhaust-smoke";
import { type CameraTuning, FollowCamera } from "./follow-camera";
import { Ground, type WetFloorTuning } from "./ground";
import { GroundLight, type GroundLightTuning } from "./ground-light";
import { HiddenMaterial } from "./hidden-material";
import { HpBar } from "./hp-bar";
import { EFFECT_LAYER, SURFACE_LAYER } from "./layers";
import {
  type LampLightTuning,
  LightBudget,
  type LightSource,
} from "./light-budget";
import { LightShafts, type ShaftTuning } from "./light-shafts";
import { MovablesView } from "./movables-view";
import { MoversView } from "./movers-view";
import {
  composePaintAtlas,
  createPaintTexture,
  type PaintAtlas,
  type Ramps,
} from "./paint-map";
import { BloomPass, type BloomTuning } from "./passes/bloom-pass";
import { FogPass, type FogTuning } from "./passes/fog-pass";
import { OutlinePass, type OutlineTuning } from "./passes/outline-pass";
import { PalettePass } from "./passes/palette-pass";
import { createPixelTarget } from "./passes/pixel-target";
import { ReflectionPass } from "./passes/reflection-pass";
import { ScenePass } from "./passes/scene-pass";
import { UpscalePass } from "./passes/upscale-pass";
import { type PitFireTuning, PitFires } from "./pit-fires";
import { type PoseSmoothing } from "./pose-smoothing";
import { PowerParticles, type PowerParticlesTuning } from "./power-particles";
import { PowerView } from "./power-view";
import { PowerupView } from "./powerup-view";
import { PropsView, type PropsData } from "./props-view";
import { Rain, type RainTuning } from "./rain";
import {
  type CloudTuning,
  type GroundTuning,
  SURFACE_ID,
  SurfaceMaterials,
} from "./surface-materials";
import { TireTracks, type TrackTuning } from "./tire-tracks";
import { type RearGlowTuning, TruckView } from "./truck-view";
import { WreckFire, type WreckFireTuning } from "./wreck-fire";

/** The index of the first rear wheel. */
const REAR_WHEEL = 2;
const SHADOW_MAP_SIZE = 1024;
/** The shares of the HP where panels fly off. */
const DAMAGE_STAGES = [0.5, 0.25, 0];
/** A hit with this damage or more also throws panels. */
const BLAST_DAMAGE = 60;
/** The white light on the paint of a frozen truck and of a chilled or slowed truck. 0..1. */
const FROZEN_WHITE = 0.8;
const CHILLED_WHITE = 0.35;

/** The data in `src/data/palettes/`. */
export interface ArenaPalette {
  /** All colors that the trucks, the effects and the HUD can have. */
  ramps: Ramps;
  /** More colors, only for the ground, the arena and the props (D072). Each ramp goes from dark to light. */
  environment: Ramps;
  structure: StructureColors;
  /** The color of the light from the side. */
  rim: string;
}

/** What the renderer needs to show one arena. The palette is the palette of this arena (D067). */
export interface ArenaScene {
  arena: ArenaData;
  props: PropsData;
  palette: ArenaPalette;
}

/** The data in `src/data/render.json` and in one file of `src/data/weather/`. */
export interface RenderTuning {
  palette: {
    /** Multiplies all light before the palette step. */
    exposure: number;
  };
  outline: OutlineTuning;
  hiddenTruck: {
    /** Share of the pixels in the silhouette of a hidden truck. 0 removes it. */
    coverage: number;
  };
  bloom: BloomTuning;
  fog: FogTuning;
  rain: RainTuning;
  lampLight: LampLightTuning;
  shafts: ShaftTuning;
  light: {
    /** Direction from the arena to the sun. */
    sunX: number;
    sunY: number;
    sunZ: number;
    sunIntensity: number;
    /** Share of the cyan in the color of the sun. */
    sunCyanShare: number;
    /** Direction from the arena to the magenta light. With Y = 0 it does not light the floor. */
    rimX: number;
    rimY: number;
    rimZ: number;
    rimIntensity: number;
    ambientIntensity: number;
  };
  wetFloor: WetFloorTuning;
  clouds: CloudTuning;
  ground: GroundTuning;
  rearGlow: RearGlowTuning;
  groundLight: GroundLightTuning;
  tracks: TrackTuning;
  /** The burned lines on the floor behind the jet of Junkburner. */
  scorch: TrackTuning;
  exhaustSmoke: SmokeTuning;
  wreckFire: WreckFireTuning;
  pitFire: PitFireTuning;
  /** The explosion of a barrel. */
  barrelFire: WreckFireTuning;
  wreckSmoke: SmokeTuning;
  hitSparks: WreckFireTuning;
  panels: WreckFireTuning;
  damageSmoke: SmokeTuning;
  powerParticles: PowerParticlesTuning;
}

interface TruckPaint {
  /** The paint areas for the geometries of this type. */
  atlas: PaintAtlas;
  texture: Texture;
  truck: Material;
  wreck: Material;
  /** Cryo: a frozen truck is ice white, and a chilled or slowed truck is pale. */
  frozen: Material;
  chilled: Material;
}

interface TruckEntry {
  view: TruckView;
  groundLight: GroundLight;
  hpBar: HpBar;
  /** The number of HP limits that the truck passed. Each one throws panels. */
  stage: number;
  size: TruckTuning["body"];
  /** Hornet only. */
  copies?: DashCopies;
}

/** Owns the scene and the passes. The order of the passes is in `drawPixelated`. */
export class Renderer {
  /** The debug tools add their objects here. */
  readonly scene = new Scene();
  /** `false` draws the scene directly at the size of the canvas. Only for debug. */
  pixelPipeline = true;

  /** The draw call counters. The debug tools read them. */
  get info(): WebGLRenderer["info"] {
    return this.webgl.info;
  }
  private readonly webgl = new WebGLRenderer({ antialias: false });
  private readonly followCamera: FollowCamera;
  private readonly projected = new Vector3();
  private readonly surfaces: SurfaceMaterials;
  private readonly arenaView: ArenaView;
  private readonly propsView: PropsView;
  private readonly movablesView: MovablesView;
  private readonly moversView: MoversView;
  private readonly barrelsView: BarrelsView;
  private readonly shafts: LightShafts;
  private readonly powerups: PowerupView;
  private readonly powerView: PowerView;
  private readonly rain: Rain;
  private readonly lightBudget: LightBudget;
  private readonly rearGlows: LightSource[] = [];
  /** The truck that the camera follows. The player has the id 1. */
  private followedId: EntityId = 1;
  /** The position of the followed truck. */
  private readonly focus = new Vector3();
  private readonly sun = new DirectionalLight();
  private readonly sunWhite: Color;
  private readonly sunCyan: Color;
  /** Lights the sides of the trucks that the sun does not light. It has no shadow. */
  private readonly rim: DirectionalLight;
  private readonly ambient: AmbientLight;
  /** The palette of the arena. */
  private readonly ramps: Ramps;
  private readonly sunDistance: number;
  private readonly arena: ArenaData;
  private readonly trucks = new Map<EntityId, TruckEntry>();
  private readonly tracks: TireTracks;
  private readonly scorch: TireTracks;
  private readonly smoke: ExhaustSmoke;
  private readonly wreckSmoke: ExhaustSmoke;
  private readonly wreckFire: WreckFire;
  private readonly pitFires: PitFires;
  private readonly barrelFire: WreckFire;
  private readonly damageSmoke: ExhaustSmoke;
  private readonly sparks: WreckFire;
  private readonly powerParticles: PowerParticles;
  private readonly panels: WreckFire;
  /** The smoke of a wreck rises from the hood. Relative to the chassis. */
  private readonly hood = new Vector3(0.5, 1, 1.2);
  private readonly point = new Vector3();
  /** The paint of each truck type. */
  private readonly paints: Record<string, TruckPaint>;
  /** A wreck has the same shape, but darker. */
  private readonly hiddenMaterial: HiddenMaterial;
  /** For flames and brake lamps. The bloom pass uses the alpha of 1. */
  private readonly glowMaterial: Material = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
  /** The light of all trucks on the floor. It does not reflect. */
  private readonly groundLights = new Group();
  /** These objects do not reflect. */
  private readonly notReflected: Object3D[] = [];
  private readonly reflectionPass = new ReflectionPass(this.notReflected);
  private readonly ground: Ground;
  private readonly scenePass = new ScenePass();
  private readonly outlineTarget = createPixelTarget();
  private readonly outlinePass: OutlinePass;
  private readonly fogPass: FogPass;
  private readonly bloomPass: BloomPass;
  private readonly palettePass: PalettePass;
  private readonly paletteTarget = createPixelTarget({
    type: UnsignedByteType,
  });
  private readonly upscalePass: UpscalePass;
  private readonly resizeObserver: ResizeObserver;

  /** Only an online match has corrections. */
  smoothing: PoseSmoothing | null = null;

  constructor(
    private readonly container: HTMLElement,
    { arena, props, palette }: ArenaScene,
    camera: CameraTuning,
    private readonly tuning: RenderTuning
  ) {
    const { ramps, environment } = palette;
    this.ramps = ramps;
    this.sunWhite = new Color(ramps.chrome[1]);
    this.sunCyan = new Color(ramps.cyan[2]);
    this.rim = new DirectionalLight(palette.rim);
    this.ambient = new AmbientLight(ramps.chrome[0]);
    this.followCamera = new FollowCamera(camera);
    const { gridCell } = this.followCamera;
    this.surfaces = new SurfaceMaterials(ramps, tuning.clouds, tuning.ground);
    this.ground = new Ground(
      arena,
      props.floor,
      environment,
      gridCell,
      this.reflectionPass.texture,
      tuning.wetFloor,
      tuning.ground
    );
    this.arenaView = new ArenaView(
      arena,
      palette.structure,
      environment.ground[1],
      this.surfaces,
      this.ground,
      props.litter,
      { ...ramps, ...environment }
    );
    this.movablesView = new MovablesView(
      arena,
      { ...ramps, ...environment },
      this.surfaces
    );
    this.moversView = new MoversView(
      arena,
      { ...ramps, ...environment },
      this.surfaces
    );
    this.barrelsView = new BarrelsView(
      arena,
      { ...ramps, ...environment },
      this.surfaces
    );
    this.propsView = new PropsView(props, ramps, environment, this.surfaces);
    this.shafts = new LightShafts(
      this.propsView.lamps,
      ramps.chrome[0],
      gridCell,
      tuning.shafts
    );
    this.rain = new Rain(ramps.chrome[0], tuning.rain);
    this.powerups = new PowerupView(arena, ramps);
    this.powerView = new PowerView(ramps);
    this.lightBudget = new LightBudget(ramps.chrome[1], ramps.magenta[1]);
    this.arena = arena;
    this.sunDistance = arena.halfSize * 1.5;
    this.addLight();

    this.tracks = new TireTracks(
      this.surfaces,
      environment.ground[0],
      tuning.tracks,
      gridCell
    );
    this.scorch = new TireTracks(
      this.surfaces,
      environment.ground[0],
      tuning.scorch,
      gridCell
    );
    this.smoke = new ExhaustSmoke(
      ramps.chrome[0],
      ramps.navy[2],
      tuning.exhaustSmoke
    );
    // Dark smoke, and fire from the bright end of the flames to the dark end.
    this.wreckSmoke = new ExhaustSmoke(
      ramps.navy[0],
      ramps.ink[0],
      tuning.wreckSmoke
    );
    const flames = [
      ramps.volt[1],
      ramps.hazard[1],
      ramps.hazard[0],
      ramps.brown[1],
    ];
    this.wreckFire = new WreckFire(flames, tuning.wreckFire);
    this.pitFires = new PitFires(arena, flames, tuning.pitFire);
    this.barrelFire = new WreckFire(flames, tuning.barrelFire);
    this.damageSmoke = new ExhaustSmoke(
      ramps.chrome[0],
      ramps.navy[2],
      tuning.damageSmoke
    );
    this.sparks = new WreckFire(
      [ramps.volt[1], ramps.volt[0], ramps.hazard[1]],
      tuning.hitSparks,
      true,
      "spark"
    );
    this.powerParticles = new PowerParticles(ramps, tuning.powerParticles);
    this.panels = new WreckFire(
      [ramps.chrome[0], ramps.brown[2], ramps.brown[1]],
      tuning.panels,
      false,
      "plate"
    );
    this.scene.add(
      this.damageSmoke.object,
      this.sparks.object,
      this.panels.object,
      this.wreckSmoke.object,
      this.wreckFire.object,
      this.pitFires.object,
      this.barrelFire.object,
      this.arenaView.object,
      this.propsView.object,
      this.movablesView.object,
      this.moversView.object,
      this.barrelsView.object,
      this.lightBudget.object,
      this.tracks.object,
      this.scorch.object,
      this.groundLights,
      this.shafts.object,
      this.smoke.object,
      this.rain.object,
      this.powerups.object,
      this.powerView.object,
      this.powerParticles.object
    );
    this.notReflected.push(
      this.arenaView.floor,
      this.arenaView.outerGround,
      this.tracks.object,
      this.scorch.object,
      this.groundLights,
      this.shafts.object,
      this.rain.object
    );

    const thunder = {
      ...truckPaint,
      legend: { ...truckPaint.legend, ...thunderPaint.legend },
    };
    const frost = {
      legend: { ...truckPaint.legend, ...frostPaint.legend },
      maps: { ...truckPaint.maps, ...frostPaint.maps },
    };
    const mammoth = {
      legend: { ...truckPaint.legend, ...mammothPaint.legend },
      maps: { ...truckPaint.maps, ...mammothPaint.maps },
    };
    // AIDEV-NOTE: Most types have their own maps. A type can have extra maps, because each type has its own atlas.
    const hades = {
      legend: { ...truckPaint.legend, ...hadesPaint.legend },
      maps: { ...truckPaint.maps, ...hadesPaint.maps },
    };
    const junkburner = {
      legend: { ...truckPaint.legend, ...junkburnerPaint.legend },
      maps: { ...truckPaint.maps, ...junkburnerPaint.maps },
    };
    const nomad = {
      legend: { ...truckPaint.legend, ...nomadPaint.legend },
      maps: { ...truckPaint.maps, ...nomadPaint.maps },
    };
    const demolisher = {
      legend: { ...truckPaint.legend, ...demolisherPaint.legend },
      maps: { ...truckPaint.maps, ...demolisherPaint.maps },
    };
    const hornet = {
      legend: { ...truckPaint.legend, ...hornetPaint.legend },
      maps: { ...truckPaint.maps, ...hornetPaint.maps },
    };
    const v8Truck = {
      legend: { ...truckPaint.legend, ...v8TruckPaint.legend },
      maps: { ...truckPaint.maps, ...v8TruckPaint.maps },
    };
    this.paints = {
      "v8-truck": this.createPaint(composePaintAtlas(v8Truck, ramps)),
      junkburner: this.createPaint(composePaintAtlas(junkburner, ramps)),
      thunder: this.createPaint(composePaintAtlas(thunder, ramps)),
      frost: this.createPaint(composePaintAtlas(frost, ramps)),
      mammoth: this.createPaint(composePaintAtlas(mammoth, ramps)),
      hades: this.createPaint(composePaintAtlas(hades, ramps)),
      nomad: this.createPaint(composePaintAtlas(nomad, ramps)),
      demolisher: this.createPaint(composePaintAtlas(demolisher, ramps)),
      hornet: this.createPaint(composePaintAtlas(hornet, ramps)),
      // Gladiator has no paint maps. All its colors are in the geometry.
      gladiator: this.createPaint(composePaintAtlas(truckPaint, ramps)),
    };
    this.hiddenMaterial = new HiddenMaterial(ramps.violet[3], gridCell);

    const { color, surface, litTarget } = this.scenePass;
    this.outlinePass = new OutlinePass(
      color,
      surface,
      ramps.violet[0],
      ramps.ink[0]
    );
    this.fogPass = new FogPass(
      this.outlineTarget.texture,
      surface,
      ramps.navy[1],
      gridCell
    );
    this.bloomPass = new BloomPass(litTarget.texture);
    this.palettePass = new PalettePass(
      litTarget.texture,
      this.bloomPass.texture,
      surface,
      Object.values(ramps).flat(),
      Object.values(environment).flat()
    );
    this.upscalePass = new UpscalePass(this.paletteTarget.texture);

    this.webgl.shadowMap.enabled = true;
    this.webgl.shadowMap.type = BasicShadowMap;
    // The pipeline draws the scene two times, but one shadow map is sufficient.
    this.webgl.shadowMap.autoUpdate = false;
    this.webgl.setPixelRatio(1);
    this.webgl.setClearAlpha(0);
    // AIDEV-NOTE: A clear before a full-screen pass would delete the depth that the scene pass and the fog pass share.
    this.webgl.autoClear = false;
    this.webgl.domElement.style.imageRendering = "pixelated";
    container.append(this.webgl.domElement);

    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(container);
  }

  private createPaint(atlas: PaintAtlas): TruckPaint {
    const texture = createPaintTexture(atlas);
    const truck = this.surfaces.create({
      id: SURFACE_ID.truck,
      map: texture,
      vertexColors: true,
      // The body is an open shell.
      side: DoubleSide,
    });
    const wreck = this.surfaces.create({
      id: SURFACE_ID.truck,
      map: texture,
      vertexColors: true,
      side: DoubleSide,
      color: this.ramps.navy[1],
    });
    const iced = (share: number): MeshToonMaterial => {
      const material = this.surfaces.create({
        id: SURFACE_ID.truck,
        map: texture,
        vertexColors: true,
        side: DoubleSide,
      });
      material.emissive.set(this.ramps.chrome[1]);
      material.emissiveIntensity = share;
      return material;
    };
    // AIDEV-NOTE: The palette pass maps the light result to the nearest palette color (D041).
    return {
      atlas,
      texture,
      truck,
      wreck,
      frozen: iced(FROZEN_WHITE),
      chilled: iced(CHILLED_WHITE),
    };
  }

  /**
   * Replaces the view of a truck, removes the tracks and the smoke, and moves the camera to the truck without a
   * transition. `activeTicks` is the active time of Ignite, Hidden Spikes or Plow, the load time of Stampede, the time of the damage
   * bonus of Sting, or 0.
   */
  spawnTruck(
    id: EntityId,
    size: TruckTuning["body"],
    type: string,
    activeTicks: number,
    wreckingBall?: WreckingBallTuning,
    blades?: BladesTuning
  ): void {
    this.removeTruck(id);
    const paint = this.paints[type] ?? this.paints.junkburner;
    const groundLight = new GroundLight(
      size,
      this.ramps,
      this.arena,
      this.followCamera.gridCell,
      this.tuning.groundLight,
      type
    );
    const view = new TruckView(
      size,
      paint.truck,
      paint.wreck,
      paint.frozen,
      paint.chilled,
      this.glowMaterial,
      this.hiddenMaterial,
      paint.atlas,
      this.ramps,
      this.tuning.rearGlow,
      groundLight,
      type,
      activeTicks,
      wreckingBall,
      blades
    );
    const { ramps } = this;
    const hpBar = new HpBar(ramps.ink[0], ramps.acid[1], ramps.magenta[1]);
    const copies =
      type === "hornet"
        ? new DashCopies(
            view.object,
            view.shape,
            ramps.violet[2],
            this.followCamera.gridCell
          )
        : undefined;
    if (copies) this.scene.add(copies.object);
    this.trucks.set(id, { view, size, groundLight, hpBar, stage: 0, copies });
    this.scene.add(view.object, hpBar.object);
    this.notReflected.push(hpBar.object);
    this.rearGlows.push(view.rearGlow);
    this.groundLights.add(groundLight.object);
    this.tracks.clear();
    this.scorch.clear();
    this.smoke.clear();
    this.wreckSmoke.clear();
    this.wreckFire.clear();
    this.pitFires.clear();
    this.barrelFire.clear();
    this.damageSmoke.clear();
    this.sparks.clear();
    this.powerParticles.clear();
    this.panels.clear();
    this.followCamera.cut();
  }

  /** Moves the camera to this truck without a transition, and follows it. */
  follow(id: EntityId): void {
    this.followedId = id;
    this.followCamera.cut();
  }

  /** Writes the place of a truck in the last picture, in art pixels from the top left corner. */
  readonly placeOf = (id: EntityId, out: { x: number; y: number }): void => {
    const entry = this.trucks.get(id);
    if (entry) this.project(entry.view.object.position, out);
  };

  /** Writes the place of the HP bar of a truck on the art canvas. Returns false if the bar is not visible. */
  readonly placeOfHpBar = (
    id: EntityId,
    out: { x: number; y: number }
  ): boolean => {
    const bar = this.trucks.get(id)?.hpBar.object;
    if (!bar?.visible) return false;
    this.project(bar.position, out);
    return true;
  };

  private project(
    position: Readonly<Vector3>,
    out: { x: number; y: number }
  ): void {
    const { x, y } = this.projected
      .copy(position)
      .project(this.followCamera.camera);
    const border = this.pixelPipeline ? ART_BORDER : 0;
    out.x = ART_W / 2 + x * (ART_W / 2 + border);
    out.y = ART_H / 2 - y * (ART_H / 2 + border);
  }

  /** Draws the state between `prev` and `curr`. Never changes the sim state. */
  draw(
    prev: Readonly<SimState>,
    curr: Readonly<SimState>,
    alpha: number,
    deltaSeconds: number
  ): void {
    const seconds = (curr.tick - 1 + alpha) * DT;
    this.smoothing?.update(deltaSeconds);
    for (let i = 0; i < curr.trucks.length; i++) {
      const truck = curr.trucks[i];
      const entry = this.trucks.get(truck.id);
      if (!entry) continue;

      const { view, size, copies } = entry;
      view.update(prev.trucks[i], truck, alpha, curr.tick);
      this.smoothing?.apply(i, view.object);
      copies?.update(view.hornet?.dashing ?? false, curr.tick);
      this.tracks.update(truck, size, curr.tick);
      if (view.junkburner?.kicking) this.scorch.update(truck, size, curr.tick);
      else if (view.hornet?.dashing || view.v8Truck?.active)
        this.scorch.update(truck, size, curr.tick, REAR_WHEEL);
      else this.scorch.stop(truck.id);
      if (truck.hp > 0) this.smoke.emit(truck, view.exhaust, curr.tick);
      this.showDamage(entry, truck, seconds, curr.tick);
      this.powerups.updateTruck(
        i,
        view.object.position,
        truck,
        truck.id !== this.followedId && truck.hp > 0,
        seconds
      );
      this.powerView.updateTruck(i, view.object, truck, seconds);
      this.powerParticles.updateTruck(view, truck, seconds);
      if (truck.id === this.followedId) {
        this.focus.copy(view.object.position);
        this.followCamera.update(
          view.object.position,
          truck.vel,
          deltaSeconds,
          this.pixelPipeline
        );
      }
    }
    this.movablesView.update(prev, curr, alpha, seconds);
    this.moversView.update(seconds);
    this.barrelsView.update(prev, curr, alpha);
    this.updateHpBars(curr);
    this.powerups.update(curr, seconds);
    this.powerView.update(seconds);
    this.powerParticles.updateTrails(curr.trails, seconds);
    this.powerParticles.update(seconds);
    this.smoke.update(seconds);
    this.wreckSmoke.update(seconds);
    this.wreckFire.update(seconds);
    this.pitFires.update(seconds);
    this.barrelFire.update(seconds);
    this.damageSmoke.update(seconds);
    this.sparks.update(seconds);
    this.panels.update(seconds);
    this.applyTuning();
    this.surfaces.update(seconds, this.tuning.bloom.neonBrightness);
    this.ground.update(this.pixelPipeline);
    this.shafts.update();
    this.rain.update(this.focus, seconds);
    this.lightBudget.update(
      this.focus,
      this.propsView.lamps,
      this.rearGlows,
      this.tuning.lampLight,
      this.tuning.rearGlow.distance
    );
    if (this.pixelPipeline) this.drawPixelated(seconds);
    else this.drawDirectly();
  }

  dispose(): void {
    this.resizeObserver.disconnect();
    for (const id of [...this.trucks.keys()]) this.removeTruck(id);
    this.arenaView.dispose();
    this.propsView.dispose();
    this.movablesView.dispose();
    this.moversView.dispose();
    this.barrelsView.dispose();
    this.shafts.dispose();
    this.rain.dispose();
    this.powerups.dispose();
    this.powerView.dispose();
    this.lightBudget.dispose();
    this.tracks.dispose();
    this.scorch.dispose();
    this.smoke.dispose();
    this.wreckSmoke.dispose();
    this.wreckFire.dispose();
    this.pitFires.dispose();
    this.barrelFire.dispose();
    this.damageSmoke.dispose();
    this.sparks.dispose();
    this.powerParticles.dispose();
    this.panels.dispose();
    this.surfaces.dispose();
    this.glowMaterial.dispose();
    for (const paint of Object.values(this.paints)) {
      paint.wreck.dispose();
      paint.frozen.dispose();
      paint.chilled.dispose();
      paint.texture.dispose();
    }
    this.hiddenMaterial.dispose();
    this.reflectionPass.dispose();
    this.scenePass.dispose();
    this.outlinePass.dispose();
    this.outlineTarget.dispose();
    this.fogPass.dispose();
    this.bloomPass.dispose();
    this.palettePass.dispose();
    this.paletteTarget.dispose();
    this.upscalePass.dispose();
    this.sun.dispose();
    this.rim.dispose();
    this.webgl.dispose();
    this.webgl.forceContextLoss();
    this.webgl.domElement.remove();
  }

  private drawPixelated(seconds: number): void {
    const { webgl, scene, followCamera, scenePass, tuning } = this;
    const { camera, texel } = followCamera;
    if (tuning.wetFloor.reflectionStrength > 0) {
      this.reflectionPass.render(webgl, scene, camera);
    }
    webgl.shadowMap.needsUpdate = true;
    scenePass.renderSurfaces(webgl, scene, camera);

    this.outlinePass.update(camera, texel, this.sun.position, tuning.outline);
    this.outlinePass.render(webgl, this.outlineTarget);
    this.fogPass.update(camera, texel, this.focus, seconds, tuning.fog);
    this.fogPass.render(webgl, scenePass.litTarget);
    scenePass.renderEffects(webgl, scene, camera);

    this.bloomPass.render(webgl, tuning.bloom);
    this.palettePass.update(tuning.bloom.strength, tuning.palette.exposure);
    this.palettePass.render(webgl, this.paletteTarget);
    this.upscalePass.subpixel.copy(followCamera.snapError);
    this.upscalePass.render(webgl, null);
  }

  private drawDirectly(): void {
    const { webgl, scene, followCamera } = this;
    const { camera } = followCamera;
    camera.layers.set(SURFACE_LAYER);
    camera.layers.enable(EFFECT_LAYER);
    webgl.shadowMap.needsUpdate = true;
    webgl.setRenderTarget(null);
    webgl.clear();
    webgl.render(scene, camera);
  }

  /** The tuning panel changes these values live. */
  private applyTuning(): void {
    const { hiddenTruck, light } = this.tuning;
    this.hiddenMaterial.coverage = hiddenTruck.coverage;
    this.sun.intensity = light.sunIntensity;
    this.sun.color.lerpColors(this.sunWhite, this.sunCyan, light.sunCyanShare);
    this.sun.position
      .set(light.sunX, light.sunY, light.sunZ)
      .setLength(this.sunDistance);
    this.rim.intensity = light.rimIntensity;
    this.rim.position.set(light.rimX, light.rimY, light.rimZ);
    this.ambient.intensity = light.ambientIntensity;
    this.surfaces.setFullLight(this.sun, this.ambient);
  }

  /** The zoom and the shake of a large hit. `strength` is 0..1. */
  impact(strength: number): void {
    this.followCamera.impact(strength);
  }

  /** The shake of a strike, in art pixels. */
  shake(pixels: number): void {
    this.followCamera.startShake(pixels);
  }

  /** The icon of the powerup above the truck. */
  pickup(id: EntityId, kind: PowerupKind, tick: number): void {
    this.powerups.pickup(id - 1, kind, tick * DT);
  }

  /** The release or the start of a power of `owner`: a ring, and for Thunder a flash and a bolt. */
  power(
    owner: EntityId,
    power: PowerId,
    pos: Readonly<Vec3>,
    radius: number,
    tick: number
  ): void {
    this.powerView.strike(power, pos, radius, tick * DT);
    this.powerParticles.release(power, pos, radius, tick * DT);
    const dash = power === "fullSend" || power === "sting";
    if (dash && owner === this.followedId) this.followCamera.kick();
    if (power === "spikes") this.flashPushed(owner, pos, radius, tick);
    const view = this.trucks.get(owner)?.view;
    if (!view) return;
    if (power !== "stampede") return;
    view.mammoth?.hit(tick);
    this.powerParticles.chunks(view, pos, tick * DT);
  }

  /** Nomad: each truck that the push moves flashes white. */
  private flashPushed(
    owner: EntityId,
    pos: Readonly<Vec3>,
    radius: number,
    tick: number
  ): void {
    for (const [id, { view }] of this.trucks) {
      const { x, z } = view.object.position;
      if (id === owner || Math.hypot(x - pos.x, z - pos.z) > radius) continue;
      view.flash(tick);
    }
  }

  /** Extra parts of a truck hit: splinters from the spikes of Nomad, and the bow wave of Bully. */
  truckHit(
    attacker: EntityId,
    target: EntityId,
    pos: Readonly<Vec3>,
    tick: number
  ): void {
    const from = this.trucks.get(attacker)?.view;
    const to = this.trucks.get(target)?.view;
    if (!from || !to) return;
    if (to.nomad?.out) {
      this.powerParticles.splinters(from, pos, tick * DT);
      from.flash(tick);
    }
    if (from.v8Truck?.active) this.powerParticles.bow(from, tick * DT);
  }

  /** The ball of Demolisher hits `target`: a white flash, sparks and panels. */
  ballHit(
    attacker: EntityId,
    target: EntityId,
    pos: Readonly<Vec3>,
    damage: number,
    tick: number
  ): void {
    const from = this.trucks.get(attacker)?.view;
    this.trucks.get(target)?.view.flash(tick);
    this.hit(pos, damage, tick);
    if (from) this.powerParticles.ballSparks(from, pos, tick * DT);
  }

  /** A blade of Gladiator cuts `target`: a bright line on its side, long sparks and one part of its body. */
  bladeCut(
    attacker: EntityId,
    target: EntityId,
    pos: Readonly<Vec3>,
    tick: number
  ): void {
    const from = this.trucks.get(attacker)?.view;
    const to = this.trucks.get(target)?.view;
    if (!from || !to) return;
    to.cut(pos, tick);
    this.powerParticles.cut(from, to, pos, tick * DT);
  }

  /** The ice of a frozen truck breaks at `pos`. */
  shatter(attacker: EntityId, pos: Readonly<Vec3>, tick: number): void {
    const view = this.trucks.get(attacker)?.view;
    if (view) this.powerParticles.shatter(view, pos, tick * DT);
  }

  /** A barrel explodes: a large ball of fire, sparks and panels. */
  explosion(pos: Readonly<Vec3>, tick: number): void {
    this.point.set(pos.x, pos.y - 0.8, pos.z);
    this.barrelFire.blast(this.point, tick * DT);
    this.hit(pos, BLAST_DAMAGE * 3, tick);
  }

  /** Sparks at the contact. A strong hit also throws panels. */
  hit(pos: Readonly<Vec3>, damage: number, tick: number): void {
    this.point.set(pos.x, pos.y - 0.8, pos.z);
    const seconds = tick * DT;
    const share = Math.min(3, Math.max(0.3, damage / 100));
    this.sparks.blast(this.point, seconds, share);
    if (damage < BLAST_DAMAGE) return;
    this.panels.blast(this.point, seconds, Math.min(1, damage / 300));
  }

  /**
   * Smoke at 50% HP, black smoke at 25%, and fire at 10%. Panels fly off at 50%, at 25% and at the elimination, and the
   * wreck explodes. AIDEV-NOTE: Only visual (D044). The fire damage is in the sim.
   */
  private showDamage(
    entry: TruckEntry,
    truck: Readonly<SimState["trucks"][number]>,
    seconds: number,
    tick: number
  ): void {
    const { position } = entry.view.object;
    const share = truck.hp / truck.maxHp;
    let stage = 0;
    for (const limit of DAMAGE_STAGES) if (share <= limit) stage += 1;
    if (stage > entry.stage) {
      this.panels.blast(position, seconds);
      if (truck.hp === 0) this.wreckFire.blast(position, seconds);
    }
    entry.stage = stage;
    if (share <= 0.1 || truck.pitTicks > 0)
      this.wreckFire.burn(truck.id, position, seconds);
    if (share <= 0.25) this.wreckSmoke.emit(truck, this.hood, tick);
    else if (share <= 0.5) this.damageSmoke.emit(truck, this.hood, tick);
  }

  /** After the camera update, because the bars face the camera. The HUD shows the HP of the followed truck. */
  private updateHpBars({ trucks }: Readonly<SimState>): void {
    const { quaternion } = this.followCamera.camera;
    for (const truck of trucks) {
      const entry = this.trucks.get(truck.id);
      if (!entry) continue;
      if (truck.id === this.followedId) {
        entry.hpBar.object.visible = false;
        continue;
      }
      const { hp, maxHp } = truck;
      const position = entry.view.object.position;
      entry.hpBar.update(position, this.focus, quaternion, hp / maxHp);
    }
  }

  private removeTruck(id: EntityId): void {
    const entry = this.trucks.get(id);
    if (!entry) return;
    this.scene.remove(entry.view.object, entry.hpBar.object);
    this.notReflected.splice(this.notReflected.indexOf(entry.hpBar.object), 1);
    entry.hpBar.dispose();
    this.groundLights.remove(entry.groundLight.object);
    this.rearGlows.splice(this.rearGlows.indexOf(entry.view.rearGlow), 1);
    if (entry.copies) this.scene.remove(entry.copies.object);
    entry.copies?.dispose();
    entry.view.dispose();
    this.trucks.delete(id);
  }

  /** One sun with a hard shadow over the full arena, and the magenta light from the other side. */
  private addLight(): void {
    const { sun, sunDistance: reach } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
    sun.shadow.radius = 0;
    sun.shadow.normalBias = 0.1;
    const { camera } = sun.shadow;
    camera.left = camera.bottom = -reach;
    camera.right = camera.top = reach;
    camera.near = 0;
    camera.far = reach * 3;
    this.scene.add(sun, this.rim, this.ambient);
  }

  private readonly resize = (): void => {
    const dpr = window.devicePixelRatio;
    const { clientWidth, clientHeight } = this.container;
    const scale = integerScale(clientWidth * dpr, clientHeight * dpr);

    // One canvas pixel is one device pixel, so the sub-pixel offset moves in device pixels.
    this.webgl.setSize(ART_W * scale, ART_H * scale, false);
    this.webgl.domElement.style.width = `${(ART_W * scale) / dpr}px`;
    this.webgl.domElement.style.height = `${(ART_H * scale) / dpr}px`;
  };
}
