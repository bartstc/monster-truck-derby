import {
  BufferAttribute,
  BufferGeometry,
  LineBasicMaterial,
  LineSegments,
  type Scene,
} from "three";

import { type Sim } from "@/sim/sim";

/** Draws the colliders of the sim. F2 shows and hides them. */
export class PhysicsLines {
  private readonly geometry = new BufferGeometry();
  private readonly material = new LineBasicMaterial({
    vertexColors: true,
    depthTest: false,
  });
  private readonly lines = new LineSegments(this.geometry, this.material);

  constructor(private readonly scene: Scene) {
    this.lines.visible = false;
    this.lines.frustumCulled = false;
    scene.add(this.lines);
    window.addEventListener("keydown", this.onKeyDown, true);
  }

  update(sim: Sim): void {
    if (!this.lines.visible) return;
    const { vertices, colors } = sim.debugLines();
    // The number of lines can change, so free the old GPU buffers first.
    this.geometry.dispose();
    this.geometry.setAttribute("position", new BufferAttribute(vertices, 3));
    this.geometry.setAttribute("color", new BufferAttribute(colors, 4));
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKeyDown, true);
    this.scene.remove(this.lines);
    this.geometry.dispose();
    this.material.dispose();
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.code !== "F2") return;
    event.preventDefault();
    if (!event.repeat) this.lines.visible = !this.lines.visible;
  };
}
