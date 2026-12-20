import { Renderer } from "@/render/renderer";
import { Sim } from "@/sim/sim";
import { type InputCommand } from "@/sim/types";

import { FixedStepClock } from "./fixed-step-clock";

/** Connects the layers and owns the frame loop. */
export class Game {
  private readonly sim = new Sim();
  private readonly clock = new FixedStepClock();
  private readonly renderer: Renderer;
  private readonly commands: InputCommand[] = [];
  private frameId = 0;
  private disposed = false;

  constructor(container: HTMLElement) {
    this.renderer = new Renderer(container);
  }

  start(): void {
    this.frameId = requestAnimationFrame(this.frame);
  }

  /** You can call this more than once. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    this.renderer.dispose();
  }

  private readonly step = (): void => {
    this.sim.step(this.commands);
  };

  private readonly frame = (nowMs: number): void => {
    const alpha = this.clock.advance(nowMs, this.step);
    this.renderer.draw(this.sim.prev, this.sim.curr, alpha);
    this.frameId = requestAnimationFrame(this.frame);
  };
}
