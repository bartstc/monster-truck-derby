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

  constructor(
    private readonly renderer: Renderer,
    options: TuningPanelOptions
  ) {
    this.panel = new TuningPanel(options);
    this.lines = new PhysicsLines(renderer.scene);
    window.addEventListener("keydown", this.onKeyDown, true);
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

  /** F3 turns the pixel pipeline off and on. */
  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.code !== "F3") return;
    event.preventDefault();
    if (!event.repeat) {
      this.renderer.pixelPipeline = !this.renderer.pixelPipeline;
    }
  };
}
