import {
  Color,
  type IUniform,
  type Texture,
  type Vector2,
  Vector4,
  type WebGLProgramParametersWithUniforms,
} from "three";

import { type ArenaData } from "@/sim/arena";

import groundShader from "./ground.frag?raw";
import { type Ramps } from "./paint-map";
import { type GroundTuning, type SurfaceExtension } from "./surface-materials";

/** The `wetFloor` values of a weather in `src/data/weather/`. */
export interface WetFloorTuning {
  /** 0 removes the reflections. */
  reflectionStrength: number;
  /** 0 removes the puddles. A larger value makes the tone of a puddle darker, by whole tones. */
  puddleDarkness: number;
  /** In meters. */
  puddleSize: number;
  /** A larger value gives more puddles. 0 gives none. */
  puddleShare: number;
  /** The largest move of a reflected row to the side, in art pixels. */
  spread: number;
}

/** The `floor` values in `src/data/arena-props/`. Sizes are in meters, and shares are 0..1. */
export interface FloorTuning {
  /** A key of `LOOKS`. */
  look: string;
  /** The large areas with a different tone. */
  zoneSize: number;
  zoneShare: number;
  /** The lumps, the patches or the stains of the look. */
  clodSize: number;
  clodShare: number;
  /** Single pixels that are one tone lighter or darker. */
  grainShare: number;
  /** The ruts, the cracks or the drifts of the look. */
  wearShare: number;
}

/** The numbers of the looks in `ground.frag`. */
const LOOKS: Record<string, number> = { dirt: 0, asphalt: 1, scrap: 2 };
/** The size of an art pixel when the truck stands: 18 m for 270 pixels. The grains are on this grid. */
const GRAIN = 18 / 270;

/**
 * The look of the ground. Each pixel is one tone of a ramp in the `environment` of the palette. The light and the rain
 * move the tone along its ramp. Lamps and reflections add light on top.
 */
export class Ground implements SurfaceExtension {
  readonly name: string;
  private readonly zone = new Vector4();
  private readonly detail = new Vector4();
  private readonly puddle = new Vector4();
  private readonly defines: string;
  private readonly uniforms: Record<string, IUniform>;

  constructor(
    arena: ArenaData,
    private readonly floor: FloorTuning,
    environment: Ramps,
    gridCell: Vector2,
    reflection: Texture,
    private readonly wetFloor: WetFloorTuning,
    private readonly ground: GroundTuning
  ) {
    const { halfSize, halfLength = halfSize, round } = arena;
    this.name = `ground-${floor.look}`;
    // AIDEV-NOTE: The shader cannot see the names of the ramps, so each ramp gives a define with its first tone and size.
    let first = 0;
    const ramps = Object.entries(environment).map(([name, tones]) => {
      const define = `#define ${name.toUpperCase()} ivec2(${first}, ${tones.length})`;
      first += tones.length;
      return define;
    });
    const obstacles = [
      ...arena.ramps.map(
        ({ x, z, width, length }) =>
          new Vector4(x, z, Math.max(width, length) / 2, 0)
      ),
      ...arena.blocks.map(
        ({ x, z, halfWidth, halfLength: half }) =>
          new Vector4(x, z, Math.max(halfWidth, half), 0)
      ),
      ...(arena.pipes ?? []).map(
        ({ x, z, width, length }) =>
          new Vector4(x, z, Math.max(width, length) / 2, 0)
      ),
    ];
    // An array of uniforms must not be empty.
    if (obstacles.length === 0) obstacles.push(new Vector4(0, 0, -1000, 0));
    this.defines = [
      `#define GROUND_LOOK ${LOOKS[floor.look] ?? LOOKS.scrap}`,
      `#define TONES ${first}`,
      `#define OBSTACLES ${obstacles.length}`,
      `#define GRAIN ${GRAIN.toFixed(8)}`,
      ...ramps,
    ].join("\n");
    this.uniforms = {
      uTones: {
        value: Object.values(environment)
          .flat()
          .map((hex) => new Color(hex)),
      },
      uObstacles: { value: obstacles },
      // Half of the size of the arena, the radius of the valley and the start of the bank.
      uArena: {
        value: new Vector4(
          halfSize,
          halfLength,
          round?.valleyRadius ?? 0,
          round ? round.radius - round.bankWidth : 0
        ),
      },
      uBankHeight: { value: round?.bankHeight ?? 0 },
      uZone: { value: this.zone },
      uDetail: { value: this.detail },
      uToneShift: { value: 0 },
      uReflection: { value: reflection },
      uGridCell: { value: gridCell },
      uReflectionStrength: { value: 0 },
      uPuddle: { value: this.puddle },
    };
  }

  readonly extend = (shader: WebGLProgramParametersWithUniforms): void => {
    Object.assign(shader.uniforms, this.uniforms);
    shader.fragmentShader = `${this.defines}\n${shader.fragmentShader.replace(
      "void main() {",
      `${groundShader}\nvoid main() {`
    )}`;
  };

  /** The reflection picture has the art resolution, so it is correct only with `pixelated`. */
  update(pixelated: boolean): void {
    const { uniforms, wetFloor, floor, ground } = this;
    this.zone.set(
      Math.max(floor.zoneSize, 0.1),
      floor.zoneShare,
      Math.max(floor.clodSize, 0.1),
      floor.clodShare
    );
    this.detail.set(floor.grainShare, floor.wearShare, 0, 0);
    uniforms.uToneShift.value = Math.round(ground.toneShift);
    uniforms.uReflectionStrength.value = pixelated
      ? wetFloor.reflectionStrength
      : 0;
    this.puddle.set(
      Math.max(wetFloor.puddleSize, 0.1),
      wetFloor.puddleShare,
      wetFloor.spread,
      Math.ceil(wetFloor.puddleDarkness)
    );
  }
}
