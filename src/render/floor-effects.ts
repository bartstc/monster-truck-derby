import { type Material, type Texture, Vector2 } from "three";

import floorEffects from "./floor-effects.frag?raw";

/** The `wetFloor` values in `src/data/render.json`. */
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

/** The `clouds` values in `src/data/render.json`. */
export interface CloudTuning {
  /** 0 removes the cloud shadows. */
  darkness: number;
  /** In meters. */
  size: number;
  share: number;
  /** In meters per second. */
  speedX: number;
  speedZ: number;
}

/** Adds puddles with reflections, and slow cloud shadows, to the material of the floor. */
export class FloorEffects {
  private readonly uniforms;

  constructor(
    material: Material,
    gridCell: Vector2,
    reflection: Texture,
    private readonly wetFloor: WetFloorTuning,
    private readonly clouds: CloudTuning
  ) {
    this.uniforms = {
      uReflection: { value: reflection },
      uGridCell: { value: gridCell },
      uReflectionStrength: { value: 0 },
      uPuddleDarkness: { value: 0 },
      uPuddleSize: { value: 1 },
      uPuddleShare: { value: 0 },
      uSpread: { value: 0 },
      uCloudDarkness: { value: 0 },
      uCloudSize: { value: 1 },
      uCloudShare: { value: 0 },
      uCloudOffset: { value: new Vector2() },
    };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader =
        `varying vec2 vGround;\n${shader.vertexShader}`.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xz;"
        );
      shader.fragmentShader =
        `${floorEffects}\n${shader.fragmentShader}`.replace(
          "#include <opaque_fragment>",
          "outgoingLight = floorEffects(outgoingLight);\n#include <opaque_fragment>"
        );
    };
  }

  /** The reflection picture has the art resolution, so it is correct only with `pixelated`. */
  update(seconds: number, pixelated: boolean): void {
    const { uniforms, wetFloor, clouds } = this;
    uniforms.uReflectionStrength.value = pixelated
      ? wetFloor.reflectionStrength
      : 0;
    uniforms.uPuddleDarkness.value = wetFloor.puddleDarkness;
    uniforms.uPuddleSize.value = wetFloor.puddleSize;
    uniforms.uPuddleShare.value = wetFloor.puddleShare;
    uniforms.uSpread.value = wetFloor.spread;
    uniforms.uCloudDarkness.value = clouds.darkness;
    uniforms.uCloudSize.value = clouds.size;
    uniforms.uCloudShare.value = clouds.share;
    uniforms.uCloudOffset.value.set(
      clouds.speedX * seconds,
      clouds.speedZ * seconds
    );
  }
}
