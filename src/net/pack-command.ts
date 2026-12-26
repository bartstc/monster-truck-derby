import { fromInt8, toInt8 } from "@/sim/serialize/quantize";
import { type InputCommand } from "@/sim/types";

import {
  FLAG_BOOST,
  FLAG_BRAKE,
  FLAG_FLIP,
  FLAG_HANDBRAKE,
  FLAG_POWER,
  type PackedCommand,
} from "./protocol/binary";

export const packCommand = (command: Readonly<InputCommand>): PackedCommand =>
  (toInt8(command.throttle) & 0xff) |
  ((toInt8(command.steer) & 0xff) << 8) |
  (command.brake ? FLAG_BRAKE : 0) |
  (command.handbrake ? FLAG_HANDBRAKE : 0) |
  (command.boost ? FLAG_BOOST : 0) |
  (command.power ? FLAG_POWER : 0) |
  (command.flip ? FLAG_FLIP : 0);

/** Writes the command into `out`. The tick and the entity do not change. */
export const unpackCommand = (
  packed: PackedCommand,
  out: InputCommand
): void => {
  // The shifts copy the sign of the int8.
  out.throttle = fromInt8((packed << 24) >> 24);
  out.steer = fromInt8((packed << 16) >> 24);
  out.brake = (packed & FLAG_BRAKE) !== 0;
  out.handbrake = (packed & FLAG_HANDBRAKE) !== 0;
  out.boost = (packed & FLAG_BOOST) !== 0;
  out.power = (packed & FLAG_POWER) !== 0;
  out.flip = (packed & FLAG_FLIP) !== 0;
};
