import { type Material, Mesh, Object3D } from "three";

import {
  createHornetBandGeometry,
  createHornetJetGeometry,
  createHornetLampGeometry,
  HORNET_BANDS,
  HORNET_LAMP_X,
  HORNET_TANK,
  HORNET_TANK_END,
} from "./hornet-geometry";
import { EFFECT_LAYER } from "./layers";
import { type BodySize, MODEL_HALF_SIZE } from "./mesh-builder";
import { type PaintAtlas, type Ramps } from "./paint-map";

/** All times are in ticks. */
const TICKS_PER_LAMP = 4;
const TICKS_PER_SWEEP = 5;
const TICKS_PER_BAND = 14;
const JET_TICKS = 10;
const JUMP_TICKS = 12;
const TICKS_PER_TREMBLE = 3;
/** Positive values lift the rear. Loaded: the nose is low. Release: the nose jumps up. */
const LOADED_PITCH_RAD = 0.05;
const JUMP_PITCH_RAD = -0.07;
/** In meters. The tremble is one art pixel. */
const TREMBLE = 0.06;
const JET_LENGTHS = [1.2, 2.2, 1.8, 1];

/**
 * The parts of Hornet that glow or move in Sting: the roof lamps, the bands of the air tanks and the air jets.
 * AIDEV-NOTE: Only visual. The pitch of the body must never go to the sim.
 */
export class HornetRig {
  readonly object = new Object3D();
  pitch = 0;
  lift = 0;

  private readonly lamps: Mesh[];
  private readonly bands: Mesh[];
  private readonly jet: Mesh;
  private startTick = 0;
  private wasLoaded = false;
  private hitTick = -Infinity;

  constructor(
    size: BodySize,
    ramps: Ramps,
    atlas: PaintAtlas,
    glowMaterial: Material,
    private readonly loadTicks: number
  ) {
    const glow = (geometry: Mesh["geometry"]): Mesh => {
      const mesh = new Mesh(geometry, glowMaterial);
      mesh.layers.set(EFFECT_LAYER);
      mesh.visible = false;
      this.object.add(mesh);
      return mesh;
    };
    this.lamps = HORNET_LAMP_X.map((_, i) =>
      glow(createHornetLampGeometry(size, ramps, atlas, i))
    );
    this.bands = HORNET_BANDS.map((_, i) =>
      glow(createHornetBandGeometry(size, ramps, atlas, i))
    );
    this.jet = glow(createHornetJetGeometry(size, ramps, atlas));
    this.jet.position.set(
      0,
      (HORNET_TANK[1] * size.halfHeight) / MODEL_HALF_SIZE.y,
      ((HORNET_TANK_END - 0.16) * size.halfLength) / MODEL_HALF_SIZE.z
    );
  }

  /** The release from the side or the rear: air shoots out of the tanks. */
  hit(tick: number): void {
    this.hitTick = tick;
  }

  update(
    powerTicks: number,
    cooldownTicks: number,
    wreck: boolean,
    tick: number
  ): void {
    const loaded = !wreck && powerTicks > 0;
    if (loaded && !this.wasLoaded) this.startTick = tick;
    this.wasLoaded = loaded;
    const age = tick - this.startTick;

    // The lamps start one by one, and then one dark lamp runs from side to side.
    const { length } = this.lamps;
    const run = Math.floor(age / TICKS_PER_SWEEP) % (length * 2 - 2);
    const off = run < length ? run : length * 2 - 2 - run;
    const started = age >= length * TICKS_PER_LAMP;
    for (let i = 0; i < length; i++) {
      this.lamps[i].visible =
        loaded && (started ? i !== off : age >= i * TICKS_PER_LAMP);
    }
    // One band goes dark for each third of the time. Idle: one band runs along the tanks while Sting is ready.
    const ready = !wreck && cooldownTicks === 0;
    const running = Math.floor(tick / TICKS_PER_BAND) % (this.bands.length + 1);
    const left = Math.ceil((powerTicks / this.loadTicks) * this.bands.length);
    for (let i = 0; i < this.bands.length; i++) {
      this.bands[i].visible = loaded ? i < left : ready && i === running;
    }

    const since = tick - this.hitTick;
    this.jet.visible = !wreck && since < JET_TICKS;
    this.jet.scale.z =
      JET_LENGTHS[Math.floor((since / JET_TICKS) * JET_LENGTHS.length)] ?? 1;
    this.pitch = loaded
      ? LOADED_PITCH_RAD
      : !wreck && since < JUMP_TICKS
        ? JUMP_PITCH_RAD * (1 - since / JUMP_TICKS)
        : 0;
    this.lift =
      loaded && Math.floor(tick / TICKS_PER_TREMBLE) % 2 === 0 ? TREMBLE : 0;
  }

  dispose(): void {
    this.object.traverse((child) => {
      if (child instanceof Mesh) (child as Mesh).geometry.dispose();
    });
  }
}
