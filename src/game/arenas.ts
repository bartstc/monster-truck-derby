import junkyardProps from "@/data/arena-props/junkyard.json";
import parkingProps from "@/data/arena-props/parking.json";
import stadiumProps from "@/data/arena-props/stadium.json";
import junkyard from "@/data/arenas/junkyard.json";
import parking from "@/data/arenas/parking.json";
import stadium from "@/data/arenas/stadium.json";
import asphaltDay from "@/data/palettes/asphalt-day.json";
import dirtDay from "@/data/palettes/dirt-day.json";
import neonNight from "@/data/palettes/neon-night.json";
import { type ArenaScene } from "@/render/renderer";

// AIDEV-NOTE: The ids are the `arenas` in `match.json`. A new arena needs its three files and a row in both lists.
const ARENAS: Record<string, ArenaScene> = {
  junkyard: { arena: junkyard, props: junkyardProps, palette: neonNight },
  stadium: { arena: stadium, props: stadiumProps, palette: dirtDay },
  parking: { arena: parking, props: parkingProps, palette: asphaltDay },
};

/** Copies, because the tuning panel changes the arena. An unknown id gives the junkyard. */
export const createArenaScene = (id: string): ArenaScene =>
  structuredClone(ARENAS[id] ?? ARENAS.junkyard);
