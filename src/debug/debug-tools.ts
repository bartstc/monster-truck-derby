import { type Renderer } from "@/render/renderer";
import { type Sim } from "@/sim/sim";

import { FrameStats } from "./frame-stats";
import { PhysicsLines } from "./physics-lines";
import { TuningPanel, type TuningPanelOptions } from "./tuning-panel";

/** All debug tools. `Game` loads this module only in development. */
export class DebugTools {
  private readonly panel: TuningPanel;
  private readonly lines: PhysicsLines;
  private readonly frameStats = new FrameStats();
  /** A moving average. */
  private drawMs = 0;
  private drawStart = 0;

  constructor(
    private readonly renderer: Renderer,
    private readonly options: TuningPanelOptions
  ) {
    this.panel = new TuningPanel(options);
    this.lines = new PhysicsLines(renderer.scene);
    window.addEventListener("keydown", this.onKeyDown, true);
  }

  /**
   * `beginDraw` and `endDraw` surround the draw. They show its draw calls and CPU time. This is the "Render, CPU" part of
   * the budget in `docs/architecture.md`. The GPU time is not in it.
   */
  beginDraw(): void {
    const { info } = this.renderer;
    // AIDEV-NOTE: One frame has many passes. Without this, each `render` call resets the counters.
    info.autoReset = false;
    info.reset();
    this.drawStart = performance.now();
  }

  endDraw(): void {
    const { info } = this.renderer;
    this.drawMs += (performance.now() - this.drawStart - this.drawMs) * 0.1;
    this.frameStats.showDraw(
      info.render.calls,
      info.render.triangles,
      this.drawMs
    );
  }

  /** Call it one time for each frame, before the draw. */
  update(sim: Sim): void {
    this.frameStats.update();
    this.panel.update(sim.curr);
    this.lines.update(sim);
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKeyDown, true);
    this.panel.dispose();
    this.lines.dispose();
    this.frameStats.dispose();
  }

  /** F3 turns the pixel pipeline off and on. F4 plays a near huge crash. */
  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.code !== "F3" && event.code !== "F4") return;
    event.preventDefault();
    if (event.repeat) return;
    if (event.code === "F4") this.options.onTestCrash();
    else this.renderer.pixelPipeline = !this.renderer.pixelPipeline;
  };
}
