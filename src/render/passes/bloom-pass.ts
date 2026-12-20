import { type Texture, Vector2, type WebGLRenderer } from "three";

import fragmentShader from "./bloom.frag?raw";
import { FullScreenPass } from "./full-screen-pass";
import { createPixelTarget } from "./pixel-target";

/** The `bloom` values of a weather in `src/data/weather/`. */
export interface BloomTuning {
  /** 0 removes the glow. */
  strength: number;
  /** In art pixels, 10 at most. */
  radius: number;
  /** The brightness of a surface with a neon color. 1 is the palette color. */
  neonBrightness: number;
}

/** Blurs the parts of the picture that emit light. The palette pass adds the result. */
export class BloomPass {
  private readonly radius = { value: 1 };
  private readonly rowTarget = createPixelTarget();
  private readonly target = createPixelTarget();
  private readonly rows: FullScreenPass;
  private readonly columns: FullScreenPass;

  constructor(source: Texture) {
    this.rows = new FullScreenPass(fragmentShader, {
      uSource: { value: source },
      uDirection: { value: new Vector2(1, 0) },
      uUseAlpha: { value: true },
      uRadius: this.radius,
    });
    this.columns = new FullScreenPass(fragmentShader, {
      uSource: { value: this.rowTarget.texture },
      uDirection: { value: new Vector2(0, 1) },
      uUseAlpha: { value: false },
      uRadius: this.radius,
    });
  }

  get texture(): Texture {
    return this.target.texture;
  }

  render(webgl: WebGLRenderer, { radius }: BloomTuning): void {
    this.radius.value = radius;
    this.rows.render(webgl, this.rowTarget);
    this.columns.render(webgl, this.target);
  }

  dispose(): void {
    this.rows.dispose();
    this.columns.dispose();
    this.rowTarget.dispose();
    this.target.dispose();
  }
}
