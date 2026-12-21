import { fromInt8, toInt8 } from "../serialize/quantize";
import { type InputCommand } from "../types";

/** Increase it when the layout changes. */
export const REPLAY_VERSION = 1;

const HEADER_BYTES = 10;
const COMMAND_BYTES = 3;
const FLAGS = ["brake", "handbrake", "boost", "power", "flip"] as const;

export interface Replay {
  seed: number;
  truckCount: number;
  ticks: number;
  /** For each tick and each truck (id 1 first): throttle int8, steer int8, flags. */
  data: Uint8Array;
}

/**
 * Records the commands of a match. The replay has no arena and no tuning: the caller makes the same `SimOptions` again.
 * AIDEV-NOTE: A replay is valid only with the same data files and the same Rapier version.
 */
export class ReplayRecorder {
  private data = new Uint8Array(65536);
  private ticks = 0;

  constructor(
    private readonly seed: number,
    private readonly truckCount: number
  ) {}

  /** Call it once for each `sim.step`, with the same commands. A truck without a command records a neutral command. */
  record(commands: readonly InputCommand[]): void {
    const size = (this.ticks + 1) * this.truckCount * COMMAND_BYTES;
    if (size > this.data.length) {
      const grown = new Uint8Array(this.data.length * 2);
      grown.set(this.data);
      this.data = grown;
    }
    let at = this.ticks * this.truckCount * COMMAND_BYTES;
    for (let id = 1; id <= this.truckCount; id++) {
      const command = commands.find((c) => c.entity === id);
      this.data[at++] = command ? toInt8(command.throttle) & 0xff : 0;
      this.data[at++] = command ? toInt8(command.steer) & 0xff : 0;
      let flags = 0;
      FLAGS.forEach((name, bit) => {
        if (command?.[name]) flags |= 1 << bit;
      });
      this.data[at++] = flags;
    }
    this.ticks += 1;
  }

  finish(): Replay {
    const length = this.ticks * this.truckCount * COMMAND_BYTES;
    return {
      seed: this.seed,
      truckCount: this.truckCount,
      ticks: this.ticks,
      data: this.data.slice(0, length),
    };
  }
}

export const encodeReplay = (replay: Replay): Uint8Array => {
  const out = new Uint8Array(HEADER_BYTES + replay.data.length);
  const view = new DataView(out.buffer);
  view.setUint8(0, REPLAY_VERSION);
  view.setInt32(1, replay.seed);
  view.setUint8(5, replay.truckCount);
  view.setUint32(6, replay.ticks);
  out.set(replay.data, HEADER_BYTES);
  return out;
};

export const decodeReplay = (bytes: Uint8Array): Replay => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint8(0) !== REPLAY_VERSION) {
    throw new Error("Replay has another version");
  }
  const truckCount = view.getUint8(5);
  const ticks = view.getUint32(6);
  const data = bytes.slice(HEADER_BYTES);
  if (data.length !== ticks * truckCount * COMMAND_BYTES) {
    throw new Error("Replay has a wrong length");
  }
  return { seed: view.getInt32(1), truckCount, ticks, data };
};

/** Writes the commands of `tick` into `out`, one for each truck. `out` needs `truckCount` entries. */
export const readReplayCommands = (
  replay: Replay,
  tick: number,
  out: InputCommand[]
): void => {
  let at = tick * replay.truckCount * COMMAND_BYTES;
  for (let i = 0; i < replay.truckCount; i++) {
    const command = out[i];
    command.tick = tick;
    command.entity = i + 1;
    command.throttle = fromInt8((replay.data[at++] << 24) >> 24);
    command.steer = fromInt8((replay.data[at++] << 24) >> 24);
    const flags = replay.data[at++];
    command.brake = (flags & 1) !== 0;
    command.handbrake = (flags & 2) !== 0;
    command.boost = (flags & 4) !== 0;
    command.power = (flags & 8) !== 0;
    command.flip = (flags & 16) !== 0;
  }
};
