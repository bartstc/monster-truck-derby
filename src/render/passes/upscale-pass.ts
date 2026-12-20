import { ShaderMaterial, Vector2, type WebGLRenderer } from "three";
import { FullScreenQuad, Pass } from "three/addons/postprocessing/Pass.js";

import { ART_BORDER, ART_H, ART_W } from "../art-resolution";

import vertexShader from "./full-screen.vert?raw";
import fragmentShader from "./upscale.frag?raw";

/** Crops the border, and scales the picture to the canvas with nearest filtering. */
export class UpscalePass extends Pass {
  /** The snap error of the camera, in art pixels. */
  readonly subpixel = new Vector2();
  private readonly material = new ShaderMaterial({
    uniforms: {
      uScene: { value: null },
      uArtSize: { value: new Vector2(ART_W, ART_H) },
      uBorder: { value: ART_BORDER },
      uSubpixel: { value: this.subpixel },
    },
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
  });
  private readonly quad = new FullScreenQuad(this.material);

  override render(
    renderer: WebGLRenderer,
    writeBuffer: Parameters<Pass["render"]>[1] | null,
    readBuffer: Parameters<Pass["render"]>[2]
  ): void {
    this.material.uniforms.uScene.value = readBuffer.texture;
    renderer.setRenderTarget(writeBuffer);
    this.quad.render(renderer);
  }

  override dispose(): void {
    this.material.dispose();
    this.quad.dispose();
  }
}
