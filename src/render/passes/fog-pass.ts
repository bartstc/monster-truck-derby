import {
  Color,
  Matrix4,
  type OrthographicCamera,
  type Texture,
  Vector2,
  Vector3,
} from "three";

import { ART_BORDER, ART_H, ART_W } from "../art-resolution";
import bayer from "../bayer.frag?raw";
import noise from "../noise.frag?raw";

import fragmentShader from "./fog.frag?raw";
import { FullScreenPass } from "./full-screen-pass";

/** The `fog` values of a weather in `src/data/weather/`. Lengths are in meters. */
export interface FogTuning {
  /** 0 removes the fog. */
  strength: number;
  /** Above this height there is no fog. */
  top: number;
  /** Near the player there is no fog. It is full at `fullRadius`. */
  clearRadius: number;
  fullRadius: number;
  /** The size of the banks of fog. With a share of 0 the fog is even. */
  patchSize: number;
  patchShare: number;
  /** In meters per second. */
  speedX: number;
  speedZ: number;
}

/** A low fog that becomes denser with the distance from the player. */
export class FogPass extends FullScreenPass {
  private readonly uniforms;

  constructor(
    scene: Texture,
    surface: Texture,
    color: string,
    gridCell: Vector2
  ) {
    const uniforms = {
      uScene: { value: scene },
      uSurface: { value: surface },
      uColor: { value: new Color(color) },
      uCameraWorld: { value: new Matrix4() },
      uPictureSize: {
        value: new Vector2(ART_W + ART_BORDER * 2, ART_H + ART_BORDER * 2),
      },
      uTexel: { value: 0 },
      uFocus: { value: new Vector3() },
      uGridCell: { value: gridCell },
      uDrift: { value: new Vector2() },
      uStrength: { value: 0 },
      uTop: { value: 0 },
      uClearRadius: { value: 0 },
      uFullRadius: { value: 0 },
      uPatchSize: { value: 1 },
      uPatchShare: { value: 0 },
    };
    super(`${bayer}\n${noise}\n${fragmentShader}`, uniforms);
    this.uniforms = uniforms;
  }

  update(
    camera: OrthographicCamera,
    texel: number,
    focus: Readonly<Vector3>,
    seconds: number,
    tuning: FogTuning
  ): void {
    const { uniforms } = this;
    uniforms.uCameraWorld.value.copy(camera.matrixWorld);
    uniforms.uTexel.value = texel;
    uniforms.uFocus.value.copy(focus);
    uniforms.uDrift.value.set(tuning.speedX * seconds, tuning.speedZ * seconds);
    uniforms.uStrength.value = tuning.strength;
    uniforms.uTop.value = tuning.top;
    uniforms.uClearRadius.value = tuning.clearRadius;
    uniforms.uFullRadius.value = Math.max(
      tuning.fullRadius,
      tuning.clearRadius + 0.01
    );
    uniforms.uPatchSize.value = tuning.patchSize;
    uniforms.uPatchShare.value = tuning.patchShare;
  }
}
