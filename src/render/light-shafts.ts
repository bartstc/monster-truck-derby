import {
  AdditiveBlending,
  Color,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  ShaderMaterial,
  type Vector2,
} from "three";

import bayer from "./bayer.frag?raw";
import { EFFECT_LAYER } from "./layers";
import { type LightSource } from "./light-budget";
import lightShafts from "./light-shafts.frag?raw";

/** The `shafts` values of a weather in `src/data/weather/`. */
export interface ShaftTuning {
  /** 0 removes the shafts. */
  strength: number;
  /** Half of the width at the lamp and at the floor, in meters. */
  topRadius: number;
  floorRadius: number;
}

/** One quad of light below each lamp. It turns to the camera around the vertical axis. */
export class LightShafts {
  readonly object: InstancedMesh;
  private readonly geometry = new PlaneGeometry(2, 1).translate(0, 0.5, 0);
  private readonly material: ShaderMaterial;
  private readonly uniforms;

  constructor(
    lamps: readonly LightSource[],
    color: string,
    gridCell: Vector2,
    private readonly tuning: ShaftTuning
  ) {
    this.uniforms = {
      uColor: { value: new Color(color) },
      uStrength: { value: 0 },
      uTopRadius: { value: 0 },
      uFloorRadius: { value: 0 },
      uGridCell: { value: gridCell },
    };
    this.material = new ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `
        uniform float uTopRadius;
        uniform float uFloorRadius;
        varying vec2 vShaft;

        void main() {
          vShaft = position.xy;
          vec4 world = modelMatrix * instanceMatrix * vec4(0.0, position.y, 0.0, 1.0);
          // The first row of the view matrix is the right side of the camera. It is horizontal.
          vec3 right = vec3(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x);
          world.xyz += right * position.x * mix(uFloorRadius, uTopRadius, position.y);
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: `${bayer}\n${lightShafts}`,
      blending: AdditiveBlending,
      premultipliedAlpha: true,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    });
    this.object = new InstancedMesh(this.geometry, this.material, lamps.length);
    this.object.frustumCulled = false;
    this.object.layers.set(EFFECT_LAYER);
    const matrix = new Matrix4();
    lamps.forEach(({ position: { x, y, z } }, i) => {
      matrix.makeScale(1, y, 1).setPosition(x, 0, z);
      this.object.setMatrixAt(i, matrix);
    });
  }

  update(): void {
    const { object, uniforms, tuning } = this;
    object.visible = tuning.strength > 0;
    uniforms.uStrength.value = tuning.strength;
    uniforms.uTopRadius.value = tuning.topRadius;
    uniforms.uFloorRadius.value = tuning.floorRadius;
  }

  dispose(): void {
    this.object.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }
}
