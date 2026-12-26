// AIDEV-NOTE: The relay uses this folder, so it imports nothing from the sim, and it has no `@/` paths.

/** A command as 24 bits: throttle int8, steer int8, flags. The relay never looks at the axes. */
export type PackedCommand = number;

export const FLAG_BRAKE = 1 << 16;
export const FLAG_HANDBRAKE = 1 << 17;
export const FLAG_BOOST = 1 << 18;
export const FLAG_POWER = 1 << 19;
export const FLAG_FLIP = 1 << 20;
/** A press that comes late must still occur, so the relay keeps these flags for one tick. */
export const PRESS_FLAGS = FLAG_POWER | FLAG_FLIP;

const COMMAND_BYTES = 3;
const INPUT_BYTES = 20;
const CONFIRM_HEADER_BYTES = 15;
const INPUT_TYPE = 1;
const CONFIRM_TYPE = 2;
/** This bit of the 16-bit record header says "the mask of the humans follows". The lower bits are the 8 trucks. */
const HUMANS_BIT = 1 << 8;
const CHANGES_BYTES = 2;

/** From a client, when its command changes, and at least one time each second. */
export interface InputMessage {
  /** The command is valid from this tick until the next change. */
  tick: number;
  command: PackedCommand;
  /** The clock of the client. The relay sends it back, so that the client can measure the connection. */
  sentMs: number;
  /** The hash of the state after a confirmed tick, or the tick 0 without a new hash. */
  hashTick: number;
  hash: number;
}

export const encodeInput = (message: Readonly<InputMessage>): Uint8Array => {
  const out = new Uint8Array(INPUT_BYTES);
  const view = new DataView(out.buffer);
  view.setUint8(0, INPUT_TYPE);
  view.setUint32(1, message.tick);
  writeCommand(view, 5, message.command);
  view.setUint32(8, message.sentMs);
  view.setUint32(12, message.hashTick);
  view.setUint32(16, message.hash);
  return out;
};

/** Null if the bytes are not an input message. */
export const decodeInput = (bytes: Uint8Array): InputMessage | null => {
  if (bytes.length !== INPUT_BYTES || bytes[0] !== INPUT_TYPE) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    tick: view.getUint32(1),
    command: readCommand(view, 5),
    sentMs: view.getUint32(8),
    hashTick: view.getUint32(12),
    hash: view.getUint32(16),
  };
};

/** Confirmed ticks from the relay. */
export interface ConfirmMessage {
  firstTick: number;
  ticks: number;
  /** `sentMs` of the last input message of this client, and the time of the relay in ticks when it came. */
  echoSentMs: number;
  echoArrival: number;
  /** One record for each tick. Refer to `writeRecord`. */
  records: Uint8Array;
}

export const encodeConfirm = (
  message: Readonly<ConfirmMessage>
): Uint8Array => {
  const out = new Uint8Array(CONFIRM_HEADER_BYTES + message.records.length);
  const view = new DataView(out.buffer);
  view.setUint8(0, CONFIRM_TYPE);
  view.setUint32(1, message.firstTick);
  view.setUint16(5, message.ticks);
  view.setUint32(7, message.echoSentMs);
  view.setFloat32(11, message.echoArrival);
  out.set(message.records, CONFIRM_HEADER_BYTES);
  return out;
};

/** Null if the bytes are not a confirm message. */
export const decodeConfirm = (bytes: Uint8Array): ConfirmMessage | null => {
  if (bytes.length < CONFIRM_HEADER_BYTES || bytes[0] !== CONFIRM_TYPE) {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    firstTick: view.getUint32(1),
    ticks: view.getUint16(5),
    echoSentMs: view.getUint32(7),
    echoArrival: view.getFloat32(11),
    records: bytes.subarray(CONFIRM_HEADER_BYTES),
  };
};

/**
 * One confirmed tick: a command for each truck, and then the mask of the trucks with a human. A record contains only the
 * differences to the row of the tick before it.
 */
export type Row = Int32Array;

/** The largest record of a match with `trucks` trucks. */
export const maxRecordBytes = (trucks: number): number =>
  CHANGES_BYTES + 1 + trucks * COMMAND_BYTES;

/** Returns the offset after the record. */
export const writeRecord = (
  out: Uint8Array,
  start: number,
  before: Row,
  row: Row
): number => {
  const view = new DataView(out.buffer, out.byteOffset, out.byteLength);
  const trucks = row.length - 1;
  let changes = 0;
  let at = start + CHANGES_BYTES;
  if (row[trucks] !== before[trucks]) {
    changes |= HUMANS_BIT;
    view.setUint8(at++, row[trucks]);
  }
  for (let i = 0; i < trucks; i++) {
    if (row[i] === before[i]) continue;
    changes |= 1 << i;
    writeCommand(view, at, row[i]);
    at += COMMAND_BYTES;
  }
  view.setUint16(start, changes);
  return at;
};

/** Changes `row` from the tick before the record to the tick of the record. Returns the offset after the record. */
export const readRecord = (
  records: Uint8Array,
  start: number,
  row: Row
): number => {
  const view = new DataView(
    records.buffer,
    records.byteOffset,
    records.byteLength
  );
  const trucks = row.length - 1;
  const changes = view.getUint16(start);
  let at = start + CHANGES_BYTES;
  if (changes & HUMANS_BIT) row[trucks] = view.getUint8(at++);
  for (let i = 0; i < trucks; i++) {
    if ((changes & (1 << i)) === 0) continue;
    row[i] = readCommand(view, at);
    at += COMMAND_BYTES;
  }
  return at;
};

const writeCommand = (
  view: DataView,
  at: number,
  command: PackedCommand
): void => {
  view.setUint8(at, command & 0xff);
  view.setUint8(at + 1, (command >> 8) & 0xff);
  view.setUint8(at + 2, (command >> 16) & 0xff);
};

const readCommand = (view: DataView, at: number): PackedCommand =>
  view.getUint8(at) |
  (view.getUint8(at + 1) << 8) |
  (view.getUint8(at + 2) << 16);
