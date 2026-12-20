import {
  type IUniform,
  NoBlending,
  ShaderMaterial,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

import vertexShader from "./full-screen.vert?raw";

/** One fragment shader on the full picture. Each pass of the pipeline extends it. */
export class FullScreenPass {
  private readonly material: ShaderMaterial;
  private readonly quad: FullScreenQuad;

  constructor(fragmentShader: string, uniforms: Record<string, IUniform>) {
    this.material = new ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      blending: NoBlending,
    });
    this.quad = new FullScreenQuad(this.material);
  }

  /** `null` draws to the canvas. */
  render(webgl: WebGLRenderer, target: WebGLRenderTarget | null): void {
    webgl.setRenderTarget(target);
    this.quad.render(webgl);
  }

  dispose(): void {
    this.material.dispose();
    this.quad.dispose();
  }
}
