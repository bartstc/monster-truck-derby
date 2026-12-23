import {
  Color,
  Group,
  Mesh,
  NoBlending,
  type Object3D,
  ShaderMaterial,
  type Vector2,
} from "three";

import bayer from "./bayer.frag?raw";
import { EFFECT_LAYER } from "./layers";

const COPY_COUNT = 3;
const TICKS_PER_COPY = 2;
const FADE_TICKS = 15;
/** The share of the pixels in each step of the fade. */
const COVERAGE = [0.75, 0.5, 0.25];
/** Meters behind the real depth, so that a new copy does not cover the truck. */
const DEPTH_BIAS = 0.4;

interface DashCopy {
  readonly object: Group;
  readonly material: ShaderMaterial;
  bornTick: number;
}

/** Hornet: flat copies of the truck that stay behind in the dash of Sting and fade with a dither. */
export class DashCopies {
  readonly object = new Group();
  private readonly copies: DashCopy[];
  /** The copies of the current dash. */
  private made = 0;

  /** `parts` are the meshes of the truck. The copies share their geometry, so the truck disposes of it. */
  constructor(
    private readonly truck: Object3D,
    private readonly parts: readonly Mesh[],
    color: string,
    gridCell: Vector2
  ) {
    this.copies = Array.from({ length: COPY_COUNT }, () => {
      const material = new ShaderMaterial({
        uniforms: {
          uColor: { value: new Color(color) },
          uGridCell: { value: gridCell },
          uCoverage: { value: 0 },
        },
        vertexShader: `
          void main() {
            vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
            viewPosition.z -= ${DEPTH_BIAS.toFixed(2)};
            gl_Position = projectionMatrix * viewPosition;
          }`,
        // The alpha is 0, so a copy has no bloom.
        fragmentShader: `
          uniform vec3 uColor;
          uniform vec2 uGridCell;
          uniform float uCoverage;
          ${bayer}

          void main() {
            if (bayer4(gl_FragCoord.xy + uGridCell) >= uCoverage) discard;
            gl_FragColor = vec4(uColor, 0.0);
          }`,
        blending: NoBlending,
        depthWrite: false,
      });
      const object = new Group();
      object.visible = false;
      for (const { geometry } of parts) {
        const mesh = new Mesh(geometry, material);
        mesh.layers.set(EFFECT_LAYER);
        object.add(mesh);
      }
      this.object.add(object);
      return { object, material, bornTick: -Infinity };
    });
  }

  /** Call it one time for each frame, after the update of the truck. */
  update(dashing: boolean, tick: number): void {
    if (!dashing) this.made = 0;
    else if (
      this.made < COPY_COUNT &&
      (this.made === 0 ||
        tick - this.copies[this.made - 1].bornTick >= TICKS_PER_COPY)
    ) {
      this.stamp(this.copies[this.made], tick);
      this.made += 1;
    }
    for (const { object, material, bornTick } of this.copies) {
      const step = Math.floor(
        ((tick - bornTick) / FADE_TICKS) * COVERAGE.length
      );
      object.visible = step < COVERAGE.length;
      if (object.visible) material.uniforms.uCoverage.value = COVERAGE[step];
    }
  }

  dispose(): void {
    for (const { material } of this.copies) material.dispose();
  }

  private stamp(copy: DashCopy, tick: number): void {
    copy.bornTick = tick;
    copy.object.position.copy(this.truck.position);
    copy.object.quaternion.copy(this.truck.quaternion);
    for (let i = 0; i < this.parts.length; i++) {
      const { position, quaternion } = this.parts[i];
      const mesh = copy.object.children[i];
      mesh.position.copy(position);
      mesh.quaternion.copy(quaternion);
    }
  }
}
