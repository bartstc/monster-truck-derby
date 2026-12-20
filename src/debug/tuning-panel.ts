import GUI from "lil-gui";

import { type SimState } from "@/sim/types";

/** Nested groups of numbers, for example the data of a truck. */
export type TuningTree = object;

export interface TuningPanelOptions {
  /** One folder for each entry. The panel changes the numbers in place. */
  groups: Record<string, TuningTree>;
  arena: { gravityScale: number };
  onRespawn: () => void;
}

const addNumbers = (gui: GUI, tree: TuningTree): void => {
  for (const [key, value] of Object.entries(tree) as [string, unknown][]) {
    if (typeof value === "number") {
      const limit = value === 0 ? 1 : value * 3;
      const min = value > 0 ? 0 : -Math.abs(limit);
      gui.add(tree as Record<string, number>, key, min, Math.abs(limit));
    } else if (
      typeof value === "object" &&
      value !== null &&
      !Array.isArray(value)
    ) {
      const title = key === "body" ? "body (after Respawn)" : key;
      addNumbers(gui.addFolder(title).close(), value);
    }
  }
};

/** Shows the speed and the boost, and changes the tuning live. Copy good values to `src/data/` manually. */
export class TuningPanel {
  private readonly gui = new GUI({ title: "Tuning" });
  private readonly readout = { speed: 0, boost: 0 };

  constructor({ groups, arena, onRespawn }: TuningPanelOptions) {
    // The mute button is in the corner above the panel.
    this.gui.domElement.style.top = "48px";
    this.gui.domElement.style.maxHeight = "calc(100% - 48px)";
    this.gui.add(this.readout, "speed").decimals(1).disable().listen();
    this.gui.add(this.readout, "boost", 0, 1).decimals(2).disable().listen();
    this.gui.add({ respawn: onRespawn }, "respawn").name("Respawn");
    this.gui.add(arena, "gravityScale", 0, 5);
    for (const [name, tree] of Object.entries(groups)) {
      addNumbers(this.gui.addFolder(name), tree);
    }
  }

  update(state: Readonly<SimState>): void {
    const [truck] = state.trucks;
    this.readout.speed = truck.speed;
    this.readout.boost = truck.boostMeter;
  }

  dispose(): void {
    this.gui.destroy();
  }
}
