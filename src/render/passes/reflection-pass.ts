import {
  type Object3D,
  type OrthographicCamera,
  type Scene,
  type WebGLRenderer,
} from "three";

import { EFFECT_LAYER, SURFACE_LAYER } from "../layers";

import { createPixelTarget } from "./pixel-target";

/** Draws the scene upside down under the floor. The wet floor reads this picture. */
export class ReflectionPass {
  private readonly target = createPixelTarget({ depthBuffer: true });

  /** The `ground` objects do not reflect. The floor must be one of them, because it reads the target. */
  constructor(private readonly ground: readonly Object3D[]) {}

  /** The visibility of each `ground` object before the pass. Reused in each frame. */
  private readonly wasVisible: boolean[] = [];

  get texture() {
    return this.target.texture;
  }

  // AIDEV-NOTE: A negative scale of the scene also mirrors the lights, and Three.js then corrects the front faces. The
  // shadow map stays the one of the normal scene, so call this before the shadow map updates.
  render(webgl: WebGLRenderer, scene: Scene, camera: OrthographicCamera): void {
    scene.scale.y = -1;
    // AIDEV-NOTE: Restore the old visibility, not `true`. The HP bar of a wreck is hidden and must stay hidden.
    const { ground, wasVisible } = this;
    wasVisible.length = ground.length;
    for (let i = 0; i < ground.length; i++) {
      wasVisible[i] = ground[i].visible;
      ground[i].visible = false;
    }

    camera.layers.set(SURFACE_LAYER);
    camera.layers.enable(EFFECT_LAYER);
    webgl.setRenderTarget(this.target);
    webgl.clear();
    webgl.render(scene, camera);

    for (let i = 0; i < ground.length; i++) ground[i].visible = wasVisible[i];
    scene.scale.y = 1;
  }

  dispose(): void {
    this.target.dispose();
  }
}
