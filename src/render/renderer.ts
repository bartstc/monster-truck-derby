import { Color, OrthographicCamera, Scene, WebGLRenderer } from "three";

import dusk from "@/data/palettes/dusk.json";
import { type SimState } from "@/sim/types";

import { ART_H, ART_W, integerScale } from "./art-resolution";

// AIDEV-TODO: Phase 1 adds the pixel pipeline and the snapped camera (docs/game/rendering.md).
export class Renderer {
  private readonly webgl = new WebGLRenderer({ antialias: false });
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera();
  private readonly resizeObserver: ResizeObserver;

  constructor(private readonly container: HTMLElement) {
    this.scene.background = new Color(dusk.ramps.steel[0]);
    this.webgl.setPixelRatio(1);
    this.webgl.setSize(ART_W, ART_H, false);
    this.webgl.domElement.style.imageRendering = "pixelated";
    container.append(this.webgl.domElement);

    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(container);
  }

  /** Draws the state between `prev` and `curr`. Never changes the sim state. */
  draw(
    _prev: Readonly<SimState>,
    _curr: Readonly<SimState>,
    _alpha: number
  ): void {
    this.webgl.render(this.scene, this.camera);
  }

  dispose(): void {
    this.resizeObserver.disconnect();
    this.webgl.dispose();
    this.webgl.forceContextLoss();
    this.webgl.domElement.remove();
  }

  private readonly resize = (): void => {
    const dpr = window.devicePixelRatio;
    const { clientWidth, clientHeight } = this.container;
    const scale = integerScale(clientWidth * dpr, clientHeight * dpr) / dpr;

    this.webgl.domElement.style.width = `${ART_W * scale}px`;
    this.webgl.domElement.style.height = `${ART_H * scale}px`;
  };
}
