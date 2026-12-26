import GUI from "lil-gui";

import {
  applyWeather,
  WEATHER_NAMES,
  type WeatherName,
  type WeatherTuning,
} from "@/render/weather";
import { type SimState } from "@/sim/types";

/** Nested groups of numbers, for example the data of a truck. */
export type TuningTree = object;

export interface TuningPanelOptions {
  /** One folder for each entry. The panel changes the numbers in place. */
  groups: Record<string, TuningTree>;
  weather: WeatherTuning;
  /** The weather at the start of the match. */
  weatherName: WeatherName;
  /** An arena can change the weather. */
  arenaId: string;
  arena: { gravityScale: number };
  onRespawn: () => void;
  /** Plays a huge crash at the player, to judge the crash sound. */
  onTestCrash: () => void;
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

/** A change of the weather replaces the live values with the values of its file. */
const addWeather = (
  gui: GUI,
  weather: WeatherTuning,
  weatherName: WeatherName,
  arenaId: string
): void => {
  const choice = { weather: weatherName };
  const select = gui.add(choice, "weather", [...WEATHER_NAMES]);
  let values = gui.addFolder("weather values").close();
  addNumbers(values, weather);
  select.onChange((name: WeatherName) => {
    applyWeather(weather, name, arenaId);
    // The limits of the sliders come from the values, so the sliders must be new.
    const closed = values._closed;
    values.destroy();
    values = gui.addFolder("weather values").open(!closed);
    addNumbers(values, weather);
  });
};

/** Shows the speed and the boost, and changes the tuning live. Copy good values to `src/data/` manually. */
export class TuningPanel {
  private readonly gui = new GUI({ title: "Tuning" });
  private readonly readout = { speed: 0, boost: 0 };

  constructor({
    groups,
    weather,
    weatherName,
    arenaId,
    arena,
    onRespawn,
    onTestCrash,
  }: TuningPanelOptions) {
    // The mute button is in the corner above the panel.
    this.gui.domElement.style.top = "48px";
    this.gui.domElement.style.maxHeight = "calc(100% - 48px)";
    this.gui.add(this.readout, "speed").decimals(1).disable().listen();
    this.gui.add(this.readout, "boost", 0, 1).decimals(2).disable().listen();
    this.gui.add({ respawn: onRespawn }, "respawn").name("Respawn");
    this.gui.add({ test: onTestCrash }, "test").name("Near huge hit (F4)");
    addWeather(this.gui.addFolder("weather"), weather, weatherName, arenaId);
    this.gui.add(arena, "gravityScale", 0, 5);
    for (const [name, tree] of Object.entries(groups)) {
      addNumbers(this.gui.addFolder(name), tree);
    }
    this.gui.close();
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
