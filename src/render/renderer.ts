import {
  AmbientLight,
  BasicShadowMap,
  Color,
  DataTexture,
  DirectionalLight,
  DoubleSide,
  Group,
  HalfFloatType,
  type Material,
  MeshBasicMaterial,
  MeshToonMaterial,
  NearestFilter,
  RedFormat,
  Scene,
  type Texture,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { RenderPixelatedPass } from "three/addons/postprocessing/RenderPixelatedPass.js";

import neonNight from "@/data/palettes/neon-night.json";
import truckPaint from "@/data/truck-paint/default.json";
import { type ArenaData } from "@/sim/arena";
import { DT } from "@/sim/constants";
import { type EntityId, type SimState } from "@/sim/types";
import { type TruckTuning } from "@/sim/vehicle/truck";

import { ArenaView } from "./arena-view";
import { ART_BORDER, ART_H, ART_W, integerScale } from "./art-resolution";
import { ExhaustSmoke, type SmokeTuning } from "./exhaust-smoke";
import {
  type CloudTuning,
  FloorEffects,
  type WetFloorTuning,
} from "./floor-effects";
import { type CameraTuning, FollowCamera } from "./follow-camera";
import { GroundLight, type GroundLightTuning } from "./ground-light";
import {
  composePaintAtlas,
  createPaintTexture,
  type PaintAtlas,
} from "./paint-map";
import { addOutlineColor } from "./passes/outline-color";
import { ReflectionPass } from "./passes/reflection-pass";
import { UpscalePass } from "./passes/upscale-pass";
import { TireTracks, type TrackTuning } from "./tire-tracks";
import { type RearGlowTuning, TruckView } from "./truck-view";

const SHADOW_MAP_SIZE = 1024;
/** Share of the sun light in each tone of a truck, from the shadow side to the sun side. */
const SHADE_STEPS = [0.25, 0.6, 1];
const TARGET_W = ART_W + ART_BORDER * 2;
const TARGET_H = ART_H + ART_BORDER * 2;

/** The data in `src/data/render.json`. */
export interface RenderTuning {
  outline: {
    depthEdgeStrength: number;
    normalEdgeStrength: number;
    /** Share of the dark violet in a silhouette. 0 gives an almost black line. */
    violetShare: number;
  };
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
  rearGlow: RearGlowTuning;
  groundLight: GroundLightTuning;
  tracks: TrackTuning;
  exhaustSmoke: SmokeTuning;
}

/** The steps of the toon material. The default filter of a data texture is nearest. */
const createShadeTexture = (steps: readonly number[]): Texture => {
  const values = Uint8Array.from(steps, (step) => step * 0xff);
  const texture = new DataTexture(values, steps.length, 1, RedFormat);
  texture.needsUpdate = true;
  return texture;
};

interface TruckEntry {
  view: TruckView;
  groundLight: GroundLight;
  size: TruckTuning["body"];
}

// AIDEV-TODO: Phase 2 replaces RenderPixelatedPass with our own scene pass (docs/game/rendering.md).
export class Renderer {
  /** The debug tools add their objects here. */
  readonly scene = new Scene();
  /** `false` draws the scene directly at the size of the canvas. Only for debug. */
  pixelPipeline = true;
  private readonly webgl = new WebGLRenderer({ antialias: false });
  private readonly followCamera: FollowCamera;
  private readonly arenaView: ArenaView;
  private readonly sun = new DirectionalLight();
  private readonly sunWhite = new Color(neonNight.ramps.chrome[1]);
  private readonly sunCyan = new Color(neonNight.ramps.cyan[2]);
  /** Lights the sides of the trucks that the sun does not light. It has no shadow. */
  private readonly rim = new DirectionalLight(neonNight.ramps.magenta[1]);
  private readonly ambient = new AmbientLight(neonNight.ramps.chrome[0]);
  private readonly sunDistance: number;
  private readonly arenaHalfSize: number;
  private readonly trucks = new Map<EntityId, TruckEntry>();
  private readonly tracks: TireTracks;
  private readonly smoke: ExhaustSmoke;
  private readonly paintAtlas: PaintAtlas;
  private readonly paintTexture: Texture;
  private readonly truckMaterial: Material;
  // AIDEV-NOTE: No depth, because the outline pass would make a small flame or lamp almost black. Only transparent objects
  // draw after the floor, and without depth the floor would cover an opaque flame.
  private readonly glowMaterial: Material = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
  /** The light of all trucks on the floor. It does not reflect. */
  private readonly groundLights = new Group();
  private readonly shadeTexture: Texture;
  private readonly pixelatedPass: RenderPixelatedPass;
  private readonly outlineTint: { value: number };
  private readonly reflectionPass: ReflectionPass;
  private readonly floorEffects: FloorEffects;
  private readonly upscalePass = new UpscalePass();
  private readonly pixelTarget = new WebGLRenderTarget(TARGET_W, TARGET_H, {
    magFilter: NearestFilter,
    minFilter: NearestFilter,
    type: HalfFloatType,
    depthBuffer: false,
  });
  private readonly resizeObserver: ResizeObserver;

  constructor(
    private readonly container: HTMLElement,
    arena: ArenaData,
    camera: CameraTuning,
    private readonly tuning: RenderTuning
  ) {
    this.followCamera = new FollowCamera(camera);
    this.arenaView = new ArenaView(arena);
    this.scene.add(this.arenaView.object);
    this.arenaHalfSize = arena.halfSize;
    this.sunDistance = arena.halfSize * 1.5;
    this.addLight();

    this.tracks = new TireTracks(
      neonNight.ramps.ink[0],
      tuning.tracks,
      this.followCamera.gridCell
    );
    this.scene.add(this.tracks.object);

    this.smoke = new ExhaustSmoke(
      neonNight.ramps.chrome[0],
      neonNight.ramps.navy[2],
      tuning.exhaustSmoke
    );
    this.scene.add(this.smoke.object);

    this.reflectionPass = new ReflectionPass(TARGET_W, TARGET_H, [
      this.arenaView.floor,
      this.tracks.object,
      this.groundLights,
    ]);
    this.scene.add(this.groundLights);
    this.floorEffects = new FloorEffects(
      this.arenaView.floorMaterial,
      this.followCamera.gridCell,
      this.reflectionPass.texture,
      tuning.wetFloor,
      tuning.clouds
    );

    this.paintAtlas = composePaintAtlas(truckPaint, neonNight.ramps);
    this.paintTexture = createPaintTexture(this.paintAtlas);
    this.shadeTexture = createShadeTexture(SHADE_STEPS);
    this.truckMaterial = new MeshToonMaterial({
      map: this.paintTexture,
      gradientMap: this.shadeTexture,
      vertexColors: true,
      // The body is an open shell.
      side: DoubleSide,
    });

    this.pixelatedPass = new RenderPixelatedPass(
      1,
      this.scene,
      this.followCamera.camera
    );
    this.pixelatedPass.setSize(TARGET_W, TARGET_H);
    this.outlineTint = addOutlineColor(
      this.pixelatedPass.pixelatedMaterial,
      new Color(neonNight.ramps.violet[0])
    );

    this.scene.background = new Color(neonNight.ramps.navy[0]);
    this.webgl.shadowMap.enabled = true;
    this.webgl.shadowMap.type = BasicShadowMap;
    // The pipeline draws the scene two times, but one shadow map is sufficient.
    this.webgl.shadowMap.autoUpdate = false;
    this.webgl.setPixelRatio(1);
    // Only the reflection picture has no background. Black adds nothing to the floor.
    this.webgl.setClearAlpha(0);
    this.webgl.domElement.style.imageRendering = "pixelated";
    container.append(this.webgl.domElement);

    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(container);
  }

  /** Replaces the view of a truck, removes the tracks and the smoke, and moves the camera to the truck without a transition. */
  spawnTruck(id: EntityId, size: TruckTuning["body"]): void {
    this.removeTruck(id);
    const groundLight = new GroundLight(
      size,
      neonNight.ramps,
      this.arenaHalfSize,
      this.followCamera.gridCell,
      this.tuning.groundLight
    );
    const view = new TruckView(
      size,
      this.truckMaterial,
      this.glowMaterial,
      this.paintAtlas,
      neonNight.ramps,
      this.tuning.rearGlow,
      groundLight
    );
    this.trucks.set(id, { view, size, groundLight });
    this.scene.add(view.object);
    this.groundLights.add(groundLight.object);
    this.tracks.clear();
    this.smoke.clear();
    this.followCamera.cut();
  }

  /** Draws the state between `prev` and `curr`. Never changes the sim state. */
  draw(
    prev: Readonly<SimState>,
    curr: Readonly<SimState>,
    alpha: number,
    deltaSeconds: number
  ): void {
    for (let i = 0; i < curr.trucks.length; i++) {
      const truck = curr.trucks[i];
      const entry = this.trucks.get(truck.id);
      if (!entry) continue;

      const { view, size } = entry;
      view.update(prev.trucks[i], truck, alpha, curr.tick);
      this.tracks.update(truck, size, curr.tick);
      this.smoke.emit(truck, view.exhaust, curr.tick);
      // The first truck is the player.
      if (i === 0) {
        this.followCamera.update(
          view.object.position,
          truck.vel,
          deltaSeconds,
          this.pixelPipeline
        );
      }
    }
    this.smoke.update((curr.tick - 1 + alpha) * DT);
    this.applyTuning();
    this.floorEffects.update(curr.tick * DT, this.pixelPipeline);
    if (this.pixelPipeline && this.tuning.wetFloor.reflectionStrength > 0) {
      this.reflectionPass.render(
        this.webgl,
        this.scene,
        this.followCamera.camera
      );
    }
    this.webgl.shadowMap.needsUpdate = true;
    if (this.pixelPipeline) this.drawPixelated();
    else this.webgl.render(this.scene, this.followCamera.camera);
  }

  dispose(): void {
    this.resizeObserver.disconnect();
    for (const id of [...this.trucks.keys()]) this.removeTruck(id);
    this.arenaView.dispose();
    this.tracks.dispose();
    this.smoke.dispose();
    this.truckMaterial.dispose();
    this.glowMaterial.dispose();
    this.paintTexture.dispose();
    this.shadeTexture.dispose();
    this.reflectionPass.dispose();
    this.pixelatedPass.dispose();
    this.upscalePass.dispose();
    this.pixelTarget.dispose();
    this.sun.dispose();
    this.rim.dispose();
    this.webgl.dispose();
    this.webgl.forceContextLoss();
    this.webgl.domElement.remove();
  }

  private drawPixelated(): void {
    const { webgl, pixelTarget, upscalePass } = this;
    this.pixelatedPass.render(webgl, pixelTarget, pixelTarget, 0, false);
    upscalePass.subpixel.copy(this.followCamera.snapError);
    upscalePass.render(webgl, null, pixelTarget);
  }

  /** The tuning panel changes these values live. */
  private applyTuning(): void {
    const { outline, light } = this.tuning;
    this.pixelatedPass.depthEdgeStrength = outline.depthEdgeStrength;
    this.pixelatedPass.normalEdgeStrength = outline.normalEdgeStrength;
    this.outlineTint.value = outline.violetShare;
    this.sun.intensity = light.sunIntensity;
    this.sun.color.lerpColors(this.sunWhite, this.sunCyan, light.sunCyanShare);
    this.sun.position
      .set(light.sunX, light.sunY, light.sunZ)
      .setLength(this.sunDistance);
    this.rim.intensity = light.rimIntensity;
    this.rim.position.set(light.rimX, light.rimY, light.rimZ);
    this.ambient.intensity = light.ambientIntensity;
  }

  private removeTruck(id: EntityId): void {
    const entry = this.trucks.get(id);
    if (!entry) return;
    this.scene.remove(entry.view.object);
    this.groundLights.remove(entry.groundLight.object);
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
