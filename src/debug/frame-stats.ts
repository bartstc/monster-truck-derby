import Stats from "stats.js";

/** Shows the frame rate in the bottom left corner, because the HP bar is at the top left. A click shows the next panel. */
export class FrameStats {
  private readonly stats = new Stats();
  private readonly readout = document.createElement("div");

  constructor() {
    const { style } = this.stats.dom;
    style.top = "auto";
    style.bottom = "0";
    document.body.append(this.stats.dom);
    Object.assign(this.readout.style, {
      position: "fixed",
      left: "80px",
      bottom: "0",
      padding: "2px 6px",
      font: "10px monospace",
      color: "#0f0",
      background: "#002",
      zIndex: "10000",
    });
    document.body.append(this.readout);
  }

  /** Call it one time for each frame. */
  update(): void {
    this.stats.update();
  }

  /** Shows the draw calls, the triangles and the CPU time of the last draw. */
  showDraw(calls: number, triangles: number, ms: number): void {
    this.readout.textContent = `${calls} calls · ${triangles} tris · ${ms.toFixed(1)} ms`;
  }

  dispose(): void {
    this.stats.dom.remove();
    this.readout.remove();
  }
}
