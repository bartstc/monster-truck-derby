import {
  Color,
  DoubleSide,
  GreaterDepth,
  ShaderMaterial,
  type Vector2,
} from "three";

import bayer from "./bayer.frag?raw";

/** A part of a truck counts as hidden only if an object is nearer by this distance, in meters. */
const TOLERANCE = 0.5;

/** Draws only the hidden parts of a truck, in one flat color with a dither. */
export class HiddenMaterial extends ShaderMaterial {
  constructor(color: string, gridCell: Vector2) {
    super({
      uniforms: {
        uColor: { value: new Color(color) },
        uGridCell: { value: gridCell },
        uCoverage: { value: 0 },
        uTolerance: { value: TOLERANCE },
      },
      vertexShader: `
        uniform float uTolerance;

        void main() {
          vec4 view = modelViewMatrix * vec4(position, 1.0);
          view.z += uTolerance;
          gl_Position = projectionMatrix * view;
        }`,
      // The last value of the surface data is 0, so the outline pass and the fog pass ignore the pixel.
      fragmentShader: `
        layout(location = 1) out highp vec4 gSurface;
        uniform vec3 uColor;
        uniform vec2 uGridCell;
        uniform float uCoverage;
        ${bayer}

        void main() {
          if (bayer4(gl_FragCoord.xy + uGridCell) >= uCoverage) discard;
          gl_FragColor = vec4(uColor, 0.0);
          gSurface = vec4(0.0);
        }`,
      side: DoubleSide,
      depthFunc: GreaterDepth,
      depthWrite: false,
    });
  }

  /** The share of the pixels with the flat color. 0 removes the effect. */
  set coverage(share: number) {
    this.visible = share > 0;
    this.uniforms.uCoverage.value = share;
  }
}
