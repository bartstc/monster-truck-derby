/** The int8 value of a command axis in -1..1. The sim and the replay both use it (multiplayer.md, rule 4). */
export const toInt8 = (value: number): number =>
  Math.round(Math.max(-1, Math.min(1, value)) * 127);

/** The axis value of an int8 step. */
export const fromInt8 = (step: number): number => step / 127;
