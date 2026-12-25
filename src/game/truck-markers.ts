import matchData from "@/data/match.json";

const { trucks } = matchData;

/**
 * The color of each truck on the map and on the arrows, as an index in `trucks` of `match.json`. It is the color of the
 * type. If two trucks have the same type, the second one gets a color that no truck of the match uses.
 */
export const markersOf = (types: readonly string[]): number[] => {
  const own = types.map((type) => trucks.findIndex((t) => t.type === type));
  const free = trucks.map((_, i) => i).filter((i) => !own.includes(i));
  return own.map((marker, i) =>
    own.indexOf(marker) === i ? marker : (free.shift() ?? marker)
  );
};
