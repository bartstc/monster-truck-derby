import {
  HalfFloatType,
  NearestFilter,
  type Object3D,
  type OrthographicCamera,
  type Scene,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";

/** Draws the scene upside down under the floor. The wet floor reads this picture. */
export class ReflectionPass {
  private readonly target: WebGLRenderTarget;

  /** The `ground` objects do not reflect. The floor must be one of them, because it reads the target. */
  constructor(
    width: number,
    height: number,
    private readonly ground: readonly Object3D[]
  ) {
    this.target = new WebGLRenderTarget(width, height, {
      magFilter: NearestFilter,
      minFilter: NearestFilter,
      type: HalfFloatType,
    });
  }

  get texture() {
    return this.target.texture;
  }

  // AIDEV-NOTE: A negative scale of the scene also mirrors the lights, and Three.js then corrects the front faces. The
  // shadow map stays the one of the normal scene, so call this before the shadow map updates.
  render(webgl: WebGLRenderer, scene: Scene, camera: OrthographicCamera): void {
    const { background } = scene;
    scene.background = null;
    scene.scale.y = -1;
    for (const object of this.ground) object.visible = false;

    webgl.setRenderTarget(this.target);
    webgl.render(scene, camera);
    webgl.setRenderTarget(null);

    for (const object of this.ground) object.visible = true;
    scene.scale.y = 1;
    scene.background = background;
  }

  dispose(): void {
    this.target.dispose();
  }
}
