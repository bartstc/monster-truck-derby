import Stats from "stats.js";

/** Shows the frame rate in the bottom left corner, because the HP bar is at the top left. A click shows the next panel. */
export class FrameStats {
  private readonly stats = new Stats();

  constructor() {
    const { style } = this.stats.dom;
    style.top = "auto";
    style.bottom = "0";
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
