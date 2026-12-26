import {
  type InputMessage,
  maxRecordBytes,
  type PackedCommand,
  PRESS_FLAGS,
  type Row,
  writeRecord,
} from "./protocol/binary";

const TICKS_PER_MS = 60 / 1000;
/** After a longer stop of the host, the match continues later. It does not jump. */
const MAX_JUMP_TICKS = 30;
/** The limit for commands that wait for their tick. A normal client has one or two. */
const MAX_WAITING = 64;

export interface RelayTuning {
  lostSeconds: number;
  idleSeconds: number;
  matchSeconds: number;
}

interface Seat {
  /** The id of the player, or 0 for a bot. */
  player: number;
  connected: boolean;
  away: boolean;
  /** Its state was different two times, so a bot drives until the end. */
  excluded: boolean;
  done: boolean;
  held: PackedCommand;
  waiting: { tick: number; command: PackedCommand }[];
  lastMessageMs: number;
  lastChangeMs: number;
  echoSentMs: number;
  echoArrival: number;
  mismatches: number;
}

/**
 * The clock and the confirmed commands of one match. It knows no physics. For each tick, it makes one row with the
 * command of each truck, and all clients calculate the match from these rows.
 */
export class RelayMatch {
  /** The last confirmed tick. */
  tick = 0;
  readonly seats: Seat[];
  private startMs: number;
  private before: Row;
  private row: Row;
  /** All records of the match, so that a player who returns can calculate it again. */
  private log = new Uint8Array(4096);
  private logEnd = 0;
  /** `offsets[tick - 1]` is the start of the record of `tick`. */
  private readonly offsets: number[] = [];
  /** For each hash tick, the hash of each seat. */
  private readonly hashes = new Map<number, Map<number, number>>();

  constructor(
    players: readonly number[],
    startMs: number,
    private readonly tuning: RelayTuning
  ) {
    this.startMs = startMs;
    this.seats = players.map((player) => ({
      player,
      connected: player > 0,
      away: false,
      excluded: false,
      done: false,
      held: 0,
      waiting: [],
      lastMessageMs: startMs,
      lastChangeMs: startMs,
      echoSentMs: 0,
      echoArrival: 0,
      mismatches: 0,
    }));
    this.before = new Int32Array(players.length + 1);
    this.row = new Int32Array(players.length + 1);
  }

  get finished(): boolean {
    return this.tick >= this.tuning.matchSeconds * 60;
  }

  input(seat: Seat, message: Readonly<InputMessage>, nowMs: number): void {
    seat.lastMessageMs = nowMs;
    seat.echoSentMs = message.sentMs;
    seat.echoArrival = (nowMs - this.startMs) * TICKS_PER_MS;
    const last = seat.waiting.at(-1)?.command ?? seat.held;
    if (message.command === last) return;
    seat.lastChangeMs = nowMs;
    if (seat.waiting.length >= MAX_WAITING) return;
    seat.waiting.push({ tick: message.tick, command: message.command });
  }

  /** The player closes the connection. The truck rolls, and after `lostSeconds` a bot drives it. */
  disconnect(seat: Seat): void {
    seat.connected = false;
    seat.waiting.length = 0;
    seat.held = 0;
  }

  /** The player is back, but a bot drives until the client says that it has all ticks. */
  reconnect(seat: Seat, nowMs: number): void {
    seat.connected = true;
    seat.away = true;
    this.forgetHashes(seat);
    seat.lastMessageMs = nowMs;
  }

  setAway(seat: Seat, away: boolean, nowMs: number): void {
    seat.away = away;
    if (away) this.forgetHashes(seat);
    seat.waiting.length = 0;
    seat.held = 0;
    seat.lastChangeMs = nowMs;
  }

  /** Confirms the ticks until now. Returns the number of new ticks. */
  advance(nowMs: number): number {
    let target = Math.floor((nowMs - this.startMs) * TICKS_PER_MS);
    const jump = target - this.tick - MAX_JUMP_TICKS;
    if (jump > 0) {
      this.startMs += jump / TICKS_PER_MS;
      target -= jump;
    }
    const first = this.tick;
    while (this.tick < target && !this.finished) this.confirm(nowMs);
    return this.tick - first;
  }

  /** The records after `tick`, until now. */
  recordsAfter(tick: number): Uint8Array {
    if (tick >= this.tick) return this.log.subarray(0, 0);
    return this.log.subarray(this.offsets[tick], this.logEnd);
  }

  /**
   * Compares the hashes of an old tick, when all clients had time to send them. Returns the seats with a different state.
   * The majority is correct. Without a majority, the seat with the lowest index is correct.
   */
  addHash(seat: Seat, tick: number, hash: number, everyTicks: number): Seat[] {
    if (tick === 0 || tick > this.tick || tick % everyTicks !== 0) return [];
    // A client that calculates the match again can still send its old state.
    if (seat.away || seat.excluded) return [];
    const own = this.hashes.get(tick) ?? new Map<number, number>();
    own.set(this.seats.indexOf(seat), hash);
    this.hashes.set(tick, own);
    const wrong: Seat[] = [];
    for (const [old, values] of this.hashes) {
      if (old > tick - 2 * everyTicks) continue;
      this.hashes.delete(old);
      const correct = this.mostFrequent(values);
      for (const [index, value] of values) {
        if (value !== correct) wrong.push(this.seats[index]);
      }
    }
    return wrong;
  }

  private forgetHashes(seat: Seat): void {
    const index = this.seats.indexOf(seat);
    for (const values of this.hashes.values()) values.delete(index);
  }

  private mostFrequent(values: ReadonlyMap<number, number>): number {
    const counts = new Map<number, number>();
    for (const [, value] of [...values].sort(([a], [b]) => a - b)) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    let best = 0;
    let bestCount = 0;
    for (const [value, count] of counts) {
      if (count > bestCount) {
        best = value;
        bestCount = count;
      }
    }
    return best;
  }

  private confirm(nowMs: number): void {
    this.tick += 1;
    const { before, row, seats } = this;
    let humans = 0;
    for (let i = 0; i < seats.length; i++) {
      const human = this.isHuman(seats[i], nowMs);
      if (human) humans |= 1 << i;
      const command = this.nextCommand(seats[i]);
      row[i] = human ? command : 0;
    }
    row[seats.length] = humans;
    const size = this.logEnd + maxRecordBytes(seats.length);
    if (size > this.log.length) {
      const grown = new Uint8Array(this.log.length * 2);
      grown.set(this.log);
      this.log = grown;
    }
    this.offsets.push(this.logEnd);
    this.logEnd = writeRecord(this.log, this.logEnd, before, row);
    this.before = row;
    this.row = before;
  }

  private isHuman(seat: Readonly<Seat>, nowMs: number): boolean {
    if (seat.player === 0 || seat.away || seat.excluded) return false;
    const { lostSeconds, idleSeconds } = this.tuning;
    if (nowMs - seat.lastMessageMs >= lostSeconds * 1000) return false;
    // A player can hold the throttle for a long time, so only a player without a command is idle.
    return seat.held !== 0 || nowMs - seat.lastChangeMs < idleSeconds * 1000;
  }

  /** The last command that is valid for the tick. A press between two ticks, or a late one, counts for this tick. */
  private nextCommand(seat: Seat): PackedCommand {
    let presses = 0;
    while (seat.waiting.length > 0 && seat.waiting[0].tick <= this.tick) {
      seat.held = seat.waiting[0].command;
      presses |= seat.held & PRESS_FLAGS;
      seat.waiting.shift();
    }
    return seat.held | presses;
  }
}

export type { Seat };
