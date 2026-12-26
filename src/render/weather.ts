import overrides from "@/data/weather/arena-overrides.json";
import night from "@/data/weather/night.json";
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

export type WeatherName = "sunny" | "rain" | "night";

const WEATHERS: Record<WeatherName, WeatherTuning> = {
  sunny,
  rain,
  night,
};

type WeatherChange = {
  [Group in keyof WeatherTuning]?: Partial<WeatherTuning[Group]>;
};

/** What an arena changes in a weather. The key is the id of the arena. */
const OVERRIDES: Record<string, Record<WeatherName, WeatherChange>> = overrides;

export const WEATHER_NAMES: readonly WeatherName[] = ["sunny", "rain", "night"];

/** A copy that you can change. */
export const createWeather = (
  name: WeatherName,
  arenaId: string
): WeatherTuning => {
  const weather = structuredClone(WEATHERS[name]);
  applyWeather(weather, name, arenaId);
  return weather;
};

/** Changes the groups of `target` in place, because the renderer keeps them. */
export const applyWeather = (
  target: WeatherTuning,
  name: WeatherName,
  arenaId: string
): void => {
  assignGroups(target, WEATHERS[name]);
  assignGroups(target, OVERRIDES[arenaId]?.[name] ?? {});
};

const assignGroups = (target: WeatherTuning, source: WeatherChange): void => {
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
