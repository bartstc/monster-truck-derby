import {
  AdditiveBlending,
  Color,
  Mesh,
  type Object3D,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
} from "three";

import { type RoundArena, roundFloorHeight } from "@/lib/round-arena";
import { type ArenaData } from "@/sim/arena";
import { type TruckTuning } from "@/sim/vehicle/truck";

import bayer from "./bayer.frag?raw";
import groundLight from "./ground-light.frag?raw";
import { EFFECT_LAYER } from "./layers";
import { type Ramps } from "./paint-map";

/** The circle is larger than the truck by this factor. */
const FOOTPRINT_FACTOR = 1.4;
/** Free space for the glow around the circle, and for the beams in front of the truck, in meters. */
const GLOW_REACH = 1.6;
const BEAM_REACH = 6;
/** Keeps the light above the floor and the tire tracks, in meters. */
const LIFT = 0.05;
/** On a round floor the plane follows the slopes only at its corners, so it needs more space. */
const ROUND_LIFT = 0.12;
/** The parts of the plane on each side. A flat floor needs one. */
const ROUND_PARTS = 16;
const PULSES_PER_SECOND = 2;

/** The `groundLight` values of a weather in `src/data/weather/`. */
export interface GroundLightTuning {
  /** The lines of the rune circle. 0 removes them. */
  lineStrength: number;
  /** The soft light around the circle. 0 removes it. */
  glowStrength: number;
  /** The cyan light in front of the truck. 0 removes it. */
  beamStrength: number;
  /** 0 stops the rotation of the circle. */
  turnRadPerSecond: number;
  /** The circle is brighter by this share at the top of a pulse. Only during the boost. */
  pulseStrength: number;
  /** Thunder: the lines are brighter by this share while the power is loaded. */
  loadStrength: number;
  /** The light disappears when the rear wheels are this high above the floor, in meters. */
  fadeHeight: number;
}

/** The rune circle (or the Thunder hex ring) and the beams of one truck on the floor. The front is +Z. */
export class GroundLight {
  readonly object: Mesh;
  private readonly forward = new Vector3();
  private readonly geometry: PlaneGeometry;
  private readonly material: ShaderMaterial;
  private readonly uniforms;
  private readonly round: RoundArena | undefined;

  constructor(
    { halfLength }: TruckTuning["body"],
    ramps: Ramps,
    arena: ArenaData,
    gridCell: Vector2,
    private readonly tuning: GroundLightTuning,
    type: string
  ) {
    const thunder = type === "thunder";
    const frost = type === "frost";
    const dracula = type === "dracula";
    const toxic = type === "toxic";
    const mammoth = type === "mammoth";
    const hades = type === "hades";
    const radius = halfLength * FOOTPRINT_FACTOR;
    const back = radius + GLOW_REACH;
    const front = halfLength + BEAM_REACH;
    const { halfSize, halfLength: halfZ = halfSize, round } = arena;
    this.round = round;
    const parts = round ? ROUND_PARTS : 1;
    this.geometry = new PlaneGeometry(back * 2, back + front, parts, parts)
      .rotateX(-Math.PI / 2)
      .translate(0, 0, (front - back) / 2);

    this.uniforms = {
      uLineColor: {
        value: new Color(
          thunder
            ? ramps.volt[1]
            : frost
              ? ramps.chrome[1]
              : dracula
                ? ramps.blood[2]
                : toxic
                  ? ramps.toxic[1]
                  : mammoth || hades
                    ? ramps.hazard[1]
                    : ramps.magenta[1]
        ),
      },
      uRingColor: {
        value: new Color(
          dracula
            ? ramps.blood[3]
            : toxic
              ? ramps.toxic[2]
              : mammoth
                ? ramps.bone[0]
                : hades
                  ? ramps.blood[1]
                  : ramps.cyan[2]
        ),
      },
      uGlowColor: {
        value: new Color(
          thunder
            ? ramps.volt[0]
            : frost
              ? ramps.cyan[0]
              : dracula
                ? ramps.blood[0]
                : toxic
                  ? ramps.toxic[0]
                  : mammoth || hades
                    ? ramps.hazard[0]
                    : ramps.magenta[0]
        ),
      },
      uOuterColor: {
        value: new Color(
          thunder
            ? ramps.blue[0]
            : frost
              ? ramps.navy[1]
              : dracula
                ? ramps.blood[0]
                : toxic
                  ? ramps.teal[0]
                  : mammoth
                    ? ramps.brown[1]
                    : hades
                      ? ramps.hazard[0]
                      : ramps.violet[1]
        ),
      },
      // 0: the rune circle. 1: the Thunder hex ring with a bolt. 2: the Frost crystal hexagon with a snowflake.
      // 3: the Dracula blood pool with ripples and a bat. 4: the Toxic hex ring with a trefoil.
      // 5: the Hades ring, broken by eight cracks. 6: the rune circle, but one dim ring while Mammoth is idle.
      uSymbol: {
        value: thunder
          ? 1
          : frost
            ? 2
            : dracula
              ? 3
              : toxic
                ? 4
                : hades
                  ? 5
                  : mammoth
                    ? 6
                    : 0,
      },
      uLoad: { value: 0 },
      uBeamColor: { value: new Color(ramps.cyan[1]) },
      uLineStrength: { value: 0 },
      uGlowStrength: { value: 0 },
      uBeamStrength: { value: 0 },
      uTurnRad: { value: 0 },
      uPulse: { value: 0 },
      uWave: { value: 1 },
      uRadius: { value: radius },
      uHalfLength: { value: halfLength },
      uArenaHalf: { value: new Vector2(halfSize, halfZ) },
      // The radius and the depth of the valley, the start and the width of the bank.
      uRound: {
        value: new Vector4(
          round?.valleyRadius ?? 0,
          round?.valleyDepth ?? 0,
          round ? round.radius - round.bankWidth : 1e6,
          round?.bankWidth ?? 1
        ),
      },
      uBankHeight: { value: round?.bankHeight ?? 0 },
      uGridCell: { value: gridCell },
    };
    this.material = new ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `
        varying vec2 vLocal;
        varying vec2 vGround;
        uniform vec4 uRound;
        uniform float uBankHeight;

        // The same shape as roundFloorHeight() in src/lib/round-arena.ts.
        float floorHeight(float radius) {
          float bank = max(0.0, (radius - uRound.z) / uRound.w);
          float dip = 1.0 - smoothstep(0.0, max(uRound.x, 0.01), radius);
          return bank * bank * uBankHeight - dip * uRound.y;
        }

        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          world.y += floorHeight(length(world.xz));
          vLocal = position.xz;
          vGround = world.xz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: `${bayer}\n${groundLight}`,
      blending: AdditiveBlending,
      // The alpha of the picture is the strength of the bloom. This light adds nothing to it.
      premultipliedAlpha: true,
      transparent: true,
      depthWrite: false,
    });
    this.object = new Mesh(this.geometry, this.material);
    this.object.layers.set(EFFECT_LAYER);
  }

  /** Only the floor gets this light. A ramp hides it. `height` is the height of the lower side of the rear wheels. */
  update(
    truck: Readonly<Object3D>,
    height: number,
    boostActive: boolean,
    loaded: boolean,
    seconds: number
  ): void {
    const { object, forward, uniforms, tuning, round } = this;
    const { x, z } = truck.position;
    const floor = round ? roundFloorHeight(round, Math.hypot(x, z)) : 0;
    const share = Math.min(
      1,
      Math.max(0, 1 - (height - floor) / tuning.fadeHeight)
    );
    forward.set(0, 0, 1).applyQuaternion(truck.quaternion);
    object.visible = share > 0;
    object.position.set(x, round ? ROUND_LIFT : LIFT, z);
    object.rotation.y = Math.atan2(forward.x, forward.z);
    object.scale.setScalar(share);

    const beat = (seconds * PULSES_PER_SECOND) % 1;
    uniforms.uPulse.value = boostActive ? tuning.pulseStrength * (1 - beat) : 0;
    uniforms.uWave.value = boostActive ? beat : 1;
    uniforms.uTurnRad.value = seconds * tuning.turnRadPerSecond;
    uniforms.uLineStrength.value = tuning.lineStrength;
    uniforms.uLoad.value = loaded ? tuning.loadStrength : 0;
    uniforms.uGlowStrength.value = tuning.glowStrength;
    uniforms.uBeamStrength.value = tuning.beamStrength;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
