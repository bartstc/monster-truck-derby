import rain from "@/data/weather/rain.json";
import sunny from "@/data/weather/sunny.json";

import { type RenderTuning } from "./renderer";

/** The groups of `RenderTuning` that each weather sets. */
export type WeatherTuning = Pick<
  RenderTuning,
  | "palette"
  | "bloom"
  | "fog"
  | "rain"
  | "lampLight"
  | "shafts"
  | "light"
  | "wetFloor"
  | "clouds"
  | "ground"
  | "groundLight"
>;

export type WeatherName = "sunny" | "rain";

const WEATHERS: Record<WeatherName, WeatherTuning> = { sunny, rain };

export const WEATHER_NAMES: readonly WeatherName[] = ["sunny", "rain"];
export const DEFAULT_WEATHER: WeatherName = "sunny";

/** A copy that you can change. */
export const createWeather = (name: WeatherName): WeatherTuning =>
  structuredClone(WEATHERS[name]);

/** Changes the groups of `target` in place, because the renderer keeps them. */
export const applyWeather = (
  target: WeatherTuning,
  name: WeatherName
): void => {
  const source = WEATHERS[name];
  Object.assign(target.palette, source.palette);
  Object.assign(target.bloom, source.bloom);
  Object.assign(target.fog, source.fog);
  Object.assign(target.rain, source.rain);
  Object.assign(target.lampLight, source.lampLight);
  Object.assign(target.shafts, source.shafts);
  Object.assign(target.light, source.light);
  Object.assign(target.wetFloor, source.wetFloor);
  Object.assign(target.clouds, source.clouds);
  Object.assign(target.ground, source.ground);
  Object.assign(target.groundLight, source.groundLight);
};
