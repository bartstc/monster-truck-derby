import {
  Color,
  type ColorRepresentation,
  DataTexture,
  type IUniform,
  type Material,
  MeshToonMaterial,
  type MeshToonMaterialParameters,
  RedFormat,
  type Texture,
  Vector2,
  type WebGLProgramParametersWithUniforms,
} from "three";

import noise from "./noise.frag?raw";
import { type Ramps } from "./paint-map";
import surface from "./surface.frag?raw";

/** Share of the light in each tone, from the shadow side to the light side. */
const TRUCK_STEPS = [0.25, 0.6, 1];
/** The first half is for faces that look away from the light. They get none, because the shadow map is too coarse for them. */
const ARENA_STEPS = [0, 0, 0, 0.5, 0.8, 1];

/** Two surfaces with the ID `ground` have no line between them. */
export const SURFACE_ID = { ground: 0, arena: 1, prop: 2, truck: 3 } as const;

/** The `clouds` values of a weather in `src/data/weather/`. */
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

/** The `ground` values of a weather. The first two are for the floor, the tracks and the land behind the walls. */
export interface GroundTuning {
  /** Multiplies the color. */
  brightness: number;
  /** 0 keeps the color. 1 gives the hue of the light `chrome`, because a bright navy looks violet. */
  paleness: number;
  /** The same for the ramps, the blocks, the walls and the props. */
  obstacleBrightness: number;
  obstaclePaleness: number;
}

/** Adds GLSL to a surface material. `name` must be different for different GLSL. */
export interface SurfaceExtension {
  name: string;
  extend: (shader: WebGLProgramParametersWithUniforms) => void;
}

interface SurfaceOptions extends MeshToonMaterialParameters {
  id: number;
  /** The full surface emits light, for example a lamp. */
  emissive?: ColorRepresentation;
  extension?: SurfaceExtension;
}

/** The steps of the toon material. The default filter of a data texture is nearest. */
const createShadeTexture = (steps: readonly number[]): Texture => {
  const values = Uint8Array.from(steps, (step) => step * 0xff);
  const texture = new DataTexture(values, steps.length, 1, RedFormat);
  texture.needsUpdate = true;
  return texture;
};

/**
 * Makes and owns the materials of all lit objects. Each material has flat tones and cloud shadows, and writes the
 * surface data for the outline pass and the fog pass.
 */
export class SurfaceMaterials {
  private readonly truckShade = createShadeTexture(TRUCK_STEPS);
  private readonly arenaShade = createShadeTexture(ARENA_STEPS);
  private readonly materials: Material[] = [];
  private readonly neonColors: Color[];
  private readonly uniforms = {
    uNeonBrightness: { value: 1 },
    uCloudDarkness: { value: 0 },
    uCloudSize: { value: 1 },
    uCloudShare: { value: 0 },
    uCloudOffset: { value: new Vector2() },
    uPaleColor: { value: new Color() },
    uGroundTone: { value: new Vector2(1, 0) },
    uObstacleTone: { value: new Vector2(1, 0) },
  };

  constructor(
    { cyan, magenta, acid, chrome, volt, blood, toxic, hazard }: Ramps,
    private readonly clouds: CloudTuning,
    private readonly ground: GroundTuning
  ) {
    this.uniforms.uPaleColor.value.set(chrome[0]);
    this.neonColors = [
      cyan[1],
      cyan[2],
      magenta[1],
      magenta[2],
      acid[1],
      volt[0],
      volt[1],
      blood[1],
      blood[2],
      toxic[1],
      toxic[2],
      hazard[1],
    ].map((hex) => new Color(hex));
  }

  create({
    id,
    emissive,
    extension,
    ...parameters
  }: SurfaceOptions): MeshToonMaterial {
    const material = new MeshToonMaterial({
      ...parameters,
      ...(emissive !== undefined && { color: emissive }),
      gradientMap: id === SURFACE_ID.truck ? this.truckShade : this.arenaShade,
    });
    const own: Record<string, IUniform> = {
      uSurfaceId: { value: id },
      uEmissive: { value: emissive === undefined ? 0 : 1 },
      uNeonColors: { value: this.neonColors },
    };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms, own);
      shader.vertexShader =
        `varying vec3 vWorld;\n${shader.vertexShader}`.replace(
          "#include <project_vertex>",
          `#include <project_vertex>
          vec4 surfacePoint = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            surfacePoint = instanceMatrix * surfacePoint;
          #endif
          vWorld = (modelMatrix * surfacePoint).xyz;`
        );
      shader.fragmentShader =
        `#define NEON_COLORS ${this.neonColors.length}\n${noise}\n${surface}\n${shader.fragmentShader}`
          .replace(
            "#include <color_fragment>",
            "#include <color_fragment>\ndiffuseColor.rgb = weatherColor(diffuseColor.rgb);"
          )
          .replace(
            "#include <opaque_fragment>",
            `float neon = emission(diffuseColor.rgb);
          outgoingLight *= cloudLight(vWorld.xz);
          outgoingLight = mix(outgoingLight, diffuseColor.rgb * uNeonBrightness, neon);
          #include <opaque_fragment>
          gl_FragColor.a = neon;
          gSurface = vec4(normal.xy, uSurfaceId, vViewPosition.z);`
          );
      extension?.extend(shader);
    };
    // AIDEV-NOTE: Three.js compares the source text of `onBeforeCompile`, and it is equal for all surface materials.
    material.customProgramCacheKey = () => extension?.name ?? "surface";
    this.materials.push(material);
    return material;
  }

  update(seconds: number, neonBrightness: number): void {
    const { uniforms, clouds, ground } = this;
    uniforms.uGroundTone.value.set(ground.brightness, ground.paleness);
    uniforms.uObstacleTone.value.set(
      ground.obstacleBrightness,
      ground.obstaclePaleness
    );
    uniforms.uNeonBrightness.value = neonBrightness;
    uniforms.uCloudDarkness.value = clouds.darkness;
    uniforms.uCloudSize.value = clouds.size;
    uniforms.uCloudShare.value = clouds.share;
    uniforms.uCloudOffset.value.set(
      clouds.speedX * seconds,
      clouds.speedZ * seconds
    );
  }

  dispose(): void {
    for (const material of this.materials) material.dispose();
    this.truckShade.dispose();
    this.arenaShade.dispose();
  }
}
