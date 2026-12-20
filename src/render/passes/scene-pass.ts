import {
  DepthTexture,
  FloatType,
  type OrthographicCamera,
  type Scene,
  type Texture,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from "three";

import { EFFECT_LAYER, HIDDEN_LAYER, SURFACE_LAYER } from "../layers";

import { createPixelTarget } from "./pixel-target";

/**
 * Draws the scene in two steps. First the surfaces, with their color and surface data. After the outlines and the fog,
 * the effects on top, with the depth of the surfaces.
 */
export class ScenePass {
  /** The fog pass writes here, and then the effects draw on it. */
  readonly litTarget: WebGLRenderTarget;
  private readonly surfaceTarget: WebGLRenderTarget;

  constructor() {
    this.surfaceTarget = createPixelTarget({ count: 2, depthBuffer: true });
    // The second texture has a distance in meters, and half floats are not exact enough for it.
    this.surfaceTarget.textures[1].type = FloatType;
    const { width, height } = this.surfaceTarget;
    const depthTexture = new DepthTexture(width, height);
    this.surfaceTarget.depthTexture = depthTexture;
    this.litTarget = createPixelTarget({ depthBuffer: true, depthTexture });
  }

  /** The alpha is the strength of the bloom. */
  get color(): Texture {
    return this.surfaceTarget.textures[0];
  }

  /** The format is in `surface.frag`. All values are 0 where there is no surface. */
  get surface(): Texture {
    return this.surfaceTarget.textures[1];
  }

  renderSurfaces(
    webgl: WebGLRenderer,
    scene: Scene,
    camera: OrthographicCamera
  ): void {
    camera.layers.set(SURFACE_LAYER);
    camera.layers.enable(HIDDEN_LAYER);
    webgl.setRenderTarget(this.surfaceTarget);
    webgl.clear();
    webgl.render(scene, camera);
  }

  renderEffects(
    webgl: WebGLRenderer,
    scene: Scene,
    camera: OrthographicCamera
  ): void {
    camera.layers.set(EFFECT_LAYER);
    webgl.setRenderTarget(this.litTarget);
    webgl.render(scene, camera);
  }

  dispose(): void {
    this.surfaceTarget.depthTexture?.dispose();
    this.surfaceTarget.dispose();
    this.litTarget.dispose();
  }
}
