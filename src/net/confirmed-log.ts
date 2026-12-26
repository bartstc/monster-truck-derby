import { type ConfirmMessage, readRecord, type Row } from "./protocol/binary";

/** The rows of a match by tick. The row 0 is before the first tick. */
export class Rows {
  readonly stride: number;
  private data: Int32Array;

  constructor(readonly trucks: number) {
    this.stride = trucks + 1;
    this.data = new Int32Array(this.stride * 4096);
  }

  /** A view of the row. Do not keep it, because a later `set` can move the data. */
  get(tick: number): Row {
    this.reserve(tick);
    return this.data.subarray(tick * this.stride, (tick + 1) * this.stride);
  }

  /** The command of the truck with this index, or the mask of the humans at the index `trucks`. */
  at(tick: number, index: number): number {
    return this.data[tick * this.stride + index] ?? 0;
  }

  put(tick: number, index: number, value: number): void {
    this.data[tick * this.stride + index] = value;
  }

  reserve(tick: number): void {
    const needed = (tick + 1) * this.stride;
    if (needed <= this.data.length) return;
    const grown = new Int32Array(Math.max(needed, this.data.length * 2));
    grown.set(this.data);
    this.data = grown;
  }
}

/** All confirmed rows that came from the relay. It also works while the sim still loads. */
export class ConfirmedLog {
  /** The last confirmed tick. */
  tick = 0;
  readonly rows: Rows;
  private readonly row: Row;

  constructor(trucks: number) {
    this.rows = new Rows(trucks);
    this.row = new Int32Array(trucks + 1);
  }

  /** Ignores ticks that it has already. Returns false when a tick is missing. */
  add(message: Readonly<ConfirmMessage>): boolean {
    const { firstTick, ticks, records } = message;
    if (firstTick > this.tick + 1) return false;
    this.row.set(this.rows.get(firstTick - 1));
    let at = 0;
    for (let tick = firstTick; tick < firstTick + ticks; tick++) {
      at = readRecord(records, at, this.row);
      if (tick <= this.tick) continue;
      this.rows.reserve(tick);
      this.rows.get(tick).set(this.row);
      this.tick = tick;
    }
    return true;
  }
}
