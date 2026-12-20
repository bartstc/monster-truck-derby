import { Color, Group, MathUtils, PointLight, type Vector3 } from "three";

/** Together six, the limit of `docs/game/rendering.md`. */
const LAMP_LIGHTS = 4;
const REAR_LIGHTS = 2;

/** A light that an object wants. It gets a real light only if it is near. */
export interface LightSource {
  readonly position: Vector3;
  /** 0 needs no light. */
  intensity: number;
}

/** The `lampLight` values of a weather in `src/data/weather/`. */
export interface LampLightTuning {
  /** 0 removes the light of the lamps, but not the shafts. */
  intensity: number;
  /** The reach of the light in meters. */
  distance: number;
  /** A lamp becomes dark between these distances from the player, so that no light appears suddenly. */
  fadeStart: number;
  fadeEnd: number;
}

/** Writes the sources that are nearest to `focus` into `out`, the nearest first. `null` fills the rest. */
export const pickNearest = <T extends LightSource>(
  sources: readonly T[],
  focus: Readonly<Vector3>,
  out: (T | null)[]
): void => {
  out.fill(null);
  for (const source of sources) {
    if (source.intensity <= 0) continue;
    const distance = source.position.distanceToSquared(focus);
    let place = out.length;
    while (place > 0) {
      const other = out[place - 1];
      if (other && other.position.distanceToSquared(focus) <= distance) break;
      if (place < out.length) out[place] = other;
      place -= 1;
    }
    if (place < out.length) out[place] = source;
  }
};

/** Gives a small, fixed number of point lights to the lamps and the truck rears near the player. */
export class LightBudget {
  readonly object = new Group();
  private readonly lampLights: PointLight[];
  private readonly rearLights: PointLight[];
  private readonly nearestLamps = new Array<LightSource | null>(
    LAMP_LIGHTS
  ).fill(null);
  private readonly nearestRears = new Array<LightSource | null>(
    REAR_LIGHTS
  ).fill(null);

  // AIDEV-NOTE: Change only the intensity. A change of `visible` or of the number of lights compiles all materials again.
  constructor(lampColor: string, rearColor: string) {
    const create = (count: number, color: string) =>
      Array.from({ length: count }, () => {
        const light = new PointLight(new Color(color), 0);
        this.object.add(light);
        return light;
      });
    this.lampLights = create(LAMP_LIGHTS, lampColor);
    this.rearLights = create(REAR_LIGHTS, rearColor);
  }

  update(
    focus: Readonly<Vector3>,
    lamps: readonly LightSource[],
    rears: readonly LightSource[],
    lampTuning: LampLightTuning,
    rearDistance: number
  ): void {
    pickNearest(lamps, focus, this.nearestLamps);
    pickNearest(rears, focus, this.nearestRears);
    for (let i = 0; i < LAMP_LIGHTS; i++) {
      const lamp = this.nearestLamps[i];
      const light = this.lampLights[i];
      light.intensity = 0;
      light.distance = lampTuning.distance;
      if (!lamp) continue;
      light.position.copy(lamp.position);
      const away = Math.hypot(
        lamp.position.x - focus.x,
        lamp.position.z - focus.z
      );
      light.intensity =
        lampTuning.intensity *
        lamp.intensity *
        (1 -
          MathUtils.smoothstep(away, lampTuning.fadeStart, lampTuning.fadeEnd));
    }
    for (let i = 0; i < REAR_LIGHTS; i++) {
      const rear = this.nearestRears[i];
      const light = this.rearLights[i];
      light.intensity = rear?.intensity ?? 0;
      light.distance = rearDistance;
      if (rear) light.position.copy(rear.position);
    }
  }

  dispose(): void {
    for (const light of this.lampLights) light.dispose();
    for (const light of this.rearLights) light.dispose();
  }
}
