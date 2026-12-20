import { Color, type OrthographicCamera, type Texture, Vector3 } from "three";

import { FullScreenPass } from "./full-screen-pass";
import fragmentShader from "./outline.frag?raw";

/** The `outline` values in `src/data/render.json`. 0 removes a line. */
export interface OutlineTuning {
  silhouetteStrength: number;
  highlightStrength: number;
}

/** Silhouettes in a dark palette color, and highlights on the edges that face the sun. */
export class OutlinePass extends FullScreenPass {
  private readonly sun: Vector3;
  private readonly uniforms;

  constructor(
    scene: Texture,
    surface: Texture,
    truckColor: string,
    arenaColor: string
  ) {
    const sun = new Vector3();
    const uniforms = {
      uScene: { value: scene },
      uSurface: { value: surface },
      uTruckColor: { value: new Color(truckColor) },
      uArenaColor: { value: new Color(arenaColor) },
      uSun: { value: sun },
      uTexel: { value: 0 },
      uSilhouetteStrength: { value: 0 },
      uHighlightStrength: { value: 0 },
    };
    super(fragmentShader, uniforms);
    this.sun = sun;
    this.uniforms = uniforms;
  }

  /** `sun` is the direction to the sun in the world. */
  update(
    camera: OrthographicCamera,
    texel: number,
    sun: Readonly<Vector3>,
    tuning: OutlineTuning
  ): void {
    this.sun.copy(sun).transformDirection(camera.matrixWorldInverse);
    this.uniforms.uTexel.value = texel;
    this.uniforms.uSilhouetteStrength.value = tuning.silhouetteStrength;
    this.uniforms.uHighlightStrength.value = tuning.highlightStrength;
  }
}
