import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  ShaderMaterial,
  Vector2,
  Vector3,
} from "three";

import { ART_BORDER, ART_H, ART_W } from "./art-resolution";
import { EFFECT_LAYER } from "./layers";
import noise from "./noise.frag?raw";
import rain from "./rain.frag?raw";

const MAX_STREAKS = 900;
const MAX_SPLASHES = 260;
/** The rain falls in a box around the player. The box is larger than the view. In meters. */
const BOX = new Vector3(52, 18, 52);

/** The `rain` values of a weather in `src/data/weather/`. */
export interface RainTuning {
  /** The brightness of the streaks. 0 removes the rain. */
  strength: number;
  splashStrength: number;
  /** The share of the streaks and the splashes, from 0 to 1. */
  amount: number;
  /** In meters per second. */
  speed: number;
  /** The length of a streak in art pixels. */
  length: number;
  splashSeconds: number;
}

/** A corner is in art pixels. The snap to whole pixels keeps each streak one pixel wide. */
const placeInPixels = `
  vec4 placeInPixels(vec3 world, vec2 corner) {
    vec4 clip = projectionMatrix * viewMatrix * vec4(world, 1.0);
    vec2 pixel = floor((clip.xy * 0.5 + 0.5) * uPictureSize) + corner;
    return vec4(pixel / uPictureSize * 2.0 - 1.0, clip.z, 1.0);
  }`;

const streakShader = `
  attribute vec3 aSeed;
  uniform vec2 uPictureSize;
  uniform vec3 uBox;
  uniform vec3 uFocus;
  uniform float uSeconds;
  uniform float uSpeed;
  uniform float uLength;
  varying float vLight;
  ${placeInPixels}

  void main() {
    // The drops stay in the world while the box moves with the player.
    vec3 low = vec3(uFocus.x - uBox.x * 0.5, 0.0, uFocus.z - uBox.z * 0.5);
    vec3 point = aSeed * uBox;
    point.y -= uSeconds * uSpeed * (0.8 + 0.4 * aSeed.x);
    point = low + mod(point - low, uBox);
    vLight = 0.5 + 0.5 * aSeed.z;
    gl_Position = placeInPixels(point, vec2(position.x, position.y * floor(uLength * (0.6 + 0.4 * aSeed.z))));
  }`;

// A splash is first one pixel, and then two pixels that move away from each other.
const splashShader = `
  attribute vec3 aSeed;
  uniform vec2 uPictureSize;
  uniform vec3 uBox;
  uniform vec3 uFocus;
  uniform float uSeconds;
  uniform float uSplashSeconds;
  varying float vLight;
  ${noise}
  ${placeInPixels}

  void main() {
    float age = uSeconds / max(uSplashSeconds, 0.05) + aSeed.y;
    float turn = floor(age);
    float stage = floor(fract(age) * 3.0);
    vec2 spot = vec2(hash(vec2(turn, aSeed.x * 91.0)), hash(vec2(turn + 5.0, aSeed.z * 73.0))) * uBox.xz;
    vec2 low = uFocus.xz - uBox.xz * 0.5;
    vec2 ground = low + mod(spot - low, uBox.xz);
    vLight = 1.0 - stage * 0.3;
    float side = aSeed.y < 0.5 ? -1.0 : 1.0;
    vec2 shift = vec2(side * stage, min(stage, 1.0));
    gl_Position = placeInPixels(vec3(ground.x, 0.08, ground.y), position.xy + shift);
  }`;

/** Random, but only for the picture. The sim does not know the rain. */
const createQuads = (count: number, pairs: boolean) => {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const seeds = Float32Array.from({ length: count * 3 }, Math.random);
  if (pairs) {
    // The two halves of a splash have the same place and the same time.
    for (let i = 0; i + 5 < seeds.length; i += 6) {
      const age = seeds[i + 1] / 2;
      seeds[i + 1] = age;
      seeds[i + 3] = seeds[i];
      seeds[i + 4] = age + 0.5;
      seeds[i + 5] = seeds[i + 2];
    }
  }
  geometry.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 3));
  return geometry;
};

/** Streaks and splashes around the player. The GPU moves them. */
export class Rain {
  readonly object = new Group();
  private readonly streaks = createQuads(MAX_STREAKS, false);
  private readonly splashes = createQuads(MAX_SPLASHES, true);
  private readonly materials: ShaderMaterial[];
  private readonly shared;
  private readonly streakStrength = { value: 0 };
  private readonly splashStrength = { value: 0 };

  constructor(
    color: string,
    private readonly tuning: RainTuning
  ) {
    this.shared = {
      uColor: { value: new Color(color) },
      uPictureSize: {
        value: new Vector2(ART_W + ART_BORDER * 2, ART_H + ART_BORDER * 2),
      },
      uBox: { value: BOX },
      uFocus: { value: new Vector3() },
      uSeconds: { value: 0 },
      uSpeed: { value: 0 },
      uLength: { value: 0 },
      uSplashSeconds: { value: 1 },
    };
    this.materials = [
      this.add(this.streaks, streakShader, this.streakStrength),
      this.add(this.splashes, splashShader, this.splashStrength),
    ];
  }

  update(focus: Readonly<Vector3>, seconds: number): void {
    const { tuning, shared } = this;
    const amount = Math.min(1, Math.max(0, tuning.amount));
    this.object.visible = tuning.strength > 0;
    this.streaks.instanceCount = Math.round(MAX_STREAKS * amount);
    this.splashes.instanceCount = Math.round((MAX_SPLASHES * amount) / 2) * 2;
    this.streakStrength.value = tuning.strength;
    this.splashStrength.value = tuning.splashStrength;
    shared.uFocus.value.copy(focus);
    shared.uSeconds.value = seconds;
    shared.uSpeed.value = tuning.speed;
    shared.uLength.value = tuning.length;
    shared.uSplashSeconds.value = tuning.splashSeconds;
  }

  dispose(): void {
    this.streaks.dispose();
    this.splashes.dispose();
    for (const material of this.materials) material.dispose();
  }

  private add(
    geometry: InstancedBufferGeometry,
    vertexShader: string,
    uStrength: { value: number }
  ): ShaderMaterial {
    const material = new ShaderMaterial({
      uniforms: { ...this.shared, uStrength },
      vertexShader,
      fragmentShader: rain,
      blending: AdditiveBlending,
      premultipliedAlpha: true,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    });
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.layers.set(EFFECT_LAYER);
    this.object.add(mesh);
    return material;
  }
}
