import {
  type Texture,
  type Vector2,
  type WebGLProgramParametersWithUniforms,
} from "three";

import floorEffects from "./floor-effects.frag?raw";
import { type SurfaceExtension } from "./surface-materials";

/** The `wetFloor` values of a weather in `src/data/weather/`. */
export interface WetFloorTuning {
  /** 0 removes the reflections. */
  reflectionStrength: number;
  puddleDarkness: number;
  /** In meters. */
  puddleSize: number;
  /** A larger value gives more puddles. 0 gives none. */
  puddleShare: number;
  /** The largest move of a reflected row to the side, in art pixels. */
  spread: number;
}

/** Adds puddles with reflections to the material of the floor. */
export class FloorEffects implements SurfaceExtension {
  readonly name = "floor";
  private readonly uniforms;

  constructor(
    gridCell: Vector2,
    reflection: Texture,
    private readonly wetFloor: WetFloorTuning
  ) {
    this.uniforms = {
      uReflection: { value: reflection },
      uGridCell: { value: gridCell },
      uReflectionStrength: { value: 0 },
      uPuddleDarkness: { value: 0 },
      uPuddleSize: { value: 1 },
      uPuddleShare: { value: 0 },
      uSpread: { value: 0 },
    };
  }

  readonly extend = (shader: WebGLProgramParametersWithUniforms): void => {
    Object.assign(shader.uniforms, this.uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `${floorEffects}\nvoid main() {`)
      .replace(
        "#include <opaque_fragment>",
        "outgoingLight = floorEffects(outgoingLight);\n#include <opaque_fragment>"
      );
  };

  /** The reflection picture has the art resolution, so it is correct only with `pixelated`. */
  update(pixelated: boolean): void {
    const { uniforms, wetFloor } = this;
    uniforms.uReflectionStrength.value = pixelated
      ? wetFloor.reflectionStrength
      : 0;
    uniforms.uPuddleDarkness.value = wetFloor.puddleDarkness;
    uniforms.uPuddleSize.value = wetFloor.puddleSize;
    uniforms.uPuddleShare.value = wetFloor.puddleShare;
    uniforms.uSpread.value = wetFloor.spread;
  }
}
