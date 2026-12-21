import defaultTruck from "@/data/trucks/default.json";
import draculaTruck from "@/data/trucks/dracula.json";
import frostTruck from "@/data/trucks/frost.json";
import mammothTruck from "@/data/trucks/mammoth.json";
import thunderTruck from "@/data/trucks/thunder.json";
import toxicTruck from "@/data/trucks/toxic.json";
import { type TruckTuning } from "@/sim/vehicle/truck";

/** The tuning of each truck type, by the name of its file. A user of the map copies it before a change. */
export const TRUCK_TYPES: Readonly<Record<string, TruckTuning>> = {
  default: defaultTruck,
  thunder: thunderTruck,
  frost: frostTruck,
  dracula: draculaTruck,
  toxic: toxicTruck,
  mammoth: mammothTruck,
};
