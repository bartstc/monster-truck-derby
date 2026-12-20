import Stats from "stats.js";

/** Shows the frame rate in the top left corner. A click shows the next panel. */
export class FrameStats {
  private readonly stats = new Stats();

  constructor() {
    document.body.append(this.stats.dom);
  }

  /** Call it one time for each frame. */
  update(): void {
    this.stats.update();
  }

  dispose(): void {
    this.stats.dom.remove();
  }
}
