import { type Texture, Vector2 } from "three";

import { ART_BORDER, ART_H, ART_W } from "../art-resolution";

import { FullScreenPass } from "./full-screen-pass";
import fragmentShader from "./upscale.frag?raw";

/** Crops the border, and scales the picture to the canvas with nearest filtering. */
export class UpscalePass extends FullScreenPass {
  /** The snap error of the camera, in art pixels. */
  readonly subpixel: Vector2;

  constructor(scene: Texture) {
    const subpixel = new Vector2();
    super(fragmentShader, {
      uScene: { value: scene },
      uArtSize: { value: new Vector2(ART_W, ART_H) },
      uBorder: { value: ART_BORDER },
      uSubpixel: { value: subpixel },
    });
    this.subpixel = subpixel;
  }
}
