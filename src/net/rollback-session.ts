import { type Bots } from "@/sim/ai/bots";
import { winnerOf } from "@/sim/match/winner-of";
import { type Sim } from "@/sim/sim";
import { type InputCommand, type SimEvent } from "@/sim/types";

import { type ConfirmedLog, Rows } from "./confirmed-log";
import { EventLog } from "./event-log";
import { packCommand, unpackCommand } from "./pack-command";
import { type PackedCommand, PRESS_FLAGS } from "./protocol/binary";
import { type TickClock } from "./tick-clock";

/** So many confirmed ticks wait for the sim that the picture only runs quickly, without sounds. */
const BEHIND_TICKS = 30;

export interface SessionTuning {
  inputDelayTicks: number;
  inputEveryTicks: number;
  snapshotTicks: number;
  hashEveryTicks: number;
  eventToleranceTicks: number;
  /** The maximum time of one frame for the ticks that wait. */
  catchUpFrameMs: number;
}

export interface SessionHandlers {
  /** Reads the keys of the player into `out`. */
  readInput: (out: InputCommand) => void;
  /** The command of the player is `command` from `tick`. */
  onInput: (tick: number, command: PackedCommand) => void;
  /** An event for effects and sounds. It is a prediction, but each event comes one time. */
  onEvent: (event: Readonly<SimEvent>, tick: number) => void;
  /** After a tick that the player sees for the first time. */
  onTick: (tick: number) => void;
  /** An event that cannot change. The statistics and the results use only these. */
  onConfirmedEvent: (event: Readonly<SimEvent>, tick: number) => void;
  /** The match has a winner or a draw at this tick, and this cannot change. */
  onEnd: (tick: number) => void;
  /** The state after a confirmed tick, for the comparison with the other players. */
  onHash: (tick: number, hash: number) => void;
  beforeRollback: () => void;
  afterRollback: () => void;
  /** The match starts again at the tick 0, so that the client can find the correct state. */
  onReset: () => void;
}

interface Snapshot {
  tick: number;
  sim: Uint8Array;
  bots: Uint8Array;
}

/**
 * Runs the sim of an online match. It runs ahead of the relay with predicted commands of the other players. When a
 * prediction was wrong, it goes back to a snapshot and calculates the ticks again.
 * AIDEV-NOTE: This is the one exception to "no allocation in a tick": a snapshot is about 370 KB, each 3 ticks.
 */
export class RollbackSession {
  /** The rows that the sim used. After `verified`, they are predictions. */
  private readonly used: Rows;
  private verified = 0;
  /** The commands of the player by tick. */
  private readonly own: Int32Array;
  private lastInput: PackedCommand = 0;
  private presses = 0;
  private readonly origin: Snapshot;
  private snapshots: Snapshot[] = [];
  /** The last tick for which `onConfirmedEvent` was called. */
  private reported = 0;
  private readonly eventLog: EventLog;
  private readonly events = new Map<number, SimEvent[]>();
  private readonly hashes = new Map<number, number>();
  /** The first tick with a winner, or 0. */
  private endTick = 0;
  private limit = Infinity;
  private readonly humans: InputCommand[];
  private readonly commands: InputCommand[];
  private readonly input: InputCommand;

  /** The bots need the ids of all trucks, and `humans` must be empty, because the rows contain the humans. */
  constructor(
    private readonly sim: Sim,
    private readonly bots: Bots,
    private readonly log: ConfirmedLog,
    private readonly clock: TickClock,
    /** The index of the truck of the player. */
    private readonly slot: number,
    private readonly tuning: SessionTuning,
    maxTicks: number,
    private readonly handlers: SessionHandlers
  ) {
    this.used = new Rows(log.rows.trucks);
    this.own = new Int32Array(maxTicks + 256);
    this.eventLog = new EventLog(tuning.eventToleranceTicks);
    this.humans = bots.commands.map((command) => ({ ...command }));
    this.commands = [...bots.commands];
    this.input = { ...bots.commands[slot] };
    bots.think(sim.curr, sim.events);
    this.origin = this.takeSnapshot();
  }

  /** The last tick of the sim. */
  get tick(): number {
    return this.sim.curr.tick;
  }

  /** The sim has a lot of confirmed ticks to calculate. */
  get behind(): boolean {
    return Math.min(this.log.tick, this.limit) - this.tick > BEHIND_TICKS;
  }

  /** The sim has the final state of the last tick. */
  get finished(): boolean {
    return this.tick === this.limit && this.verified === this.limit;
  }

  /** The match ends after this tick. */
  stopAt(tick: number): void {
    this.limit = tick;
    if (this.tick <= tick) return;
    this.rollback(tick, tick);
  }

  /** The state is wrong, so this calculates the match again from the start. */
  restart(): void {
    this.load(this.origin);
    this.snapshots = [];
    this.verified = 0;
    this.reported = 0;
    this.endTick = 0;
    this.limit = Infinity;
    this.eventLog.rollback(0);
    this.events.clear();
    this.hashes.clear();
    this.handlers.onReset();
  }

  /** Runs the ticks until now. Returns the interpolation factor in [0, 1]. */
  update(nowMs: number, readMs: () => number): number {
    this.verify();
    this.clock.advance(nowMs, this.log.tick);
    const position = Math.min(this.clock.position, this.limit);
    const target = Math.floor(position);
    const stopMs = nowMs + this.tuning.catchUpFrameMs;
    while (this.tick < target) {
      const next = this.tick + 1;
      const behind = this.behind;
      if (!behind) this.sampleInput(next);
      this.step(next, !behind);
      if (!behind) this.handlers.onTick(next);
      if (this.tick % 8 === 0 && readMs() > stopMs) break;
    }
    this.verify();
    this.report();
    // The clock can go back a little. Then the picture waits at the last tick.
    if (this.tick !== target) return 1;
    return this.tick === this.limit ? 1 : position - target;
  }

  /** The keys change the command of a later tick, so that it comes to the relay in time. */
  private sampleInput(tick: number): void {
    const { inputDelayTicks, inputEveryTicks } = this.tuning;
    this.handlers.readInput(this.input);
    const command = packCommand(this.input);
    this.presses |= command & PRESS_FLAGS;
    if (tick % inputEveryTicks === 0) {
      const next = command | this.presses;
      this.presses = 0;
      if (next !== this.lastInput) {
        this.lastInput = next;
        this.handlers.onInput(tick + inputDelayTicks, next);
      }
    }
    this.own[tick + inputDelayTicks] = this.lastInput;
  }

  /** Compares the confirmed rows with the used rows. */
  private verify(): void {
    const end = Math.min(this.log.tick, this.tick);
    const { rows } = this.log;
    for (let tick = this.verified + 1; tick <= end; tick++) {
      for (let i = 0; i < rows.stride; i++) {
        if (rows.at(tick, i) === this.used.at(tick, i)) continue;
        this.handlers.beforeRollback();
        this.rollback(tick - 1, this.tick);
        this.handlers.afterRollback();
        // The new ticks used the confirmed rows, so all rows until `end` are correct.
        this.verified = end;
        this.prune();
        return;
      }
    }
    this.verified = Math.max(this.verified, end);
    this.prune();
  }

  private prune(): void {
    while (
      this.snapshots.length > 1 &&
      this.snapshots[1].tick <= this.verified
    ) {
      this.snapshots.shift();
    }
  }

  /** Goes back to the last snapshot that is not after `correct`, and runs again until `end`. */
  private rollback(correct: number, end: number): void {
    while ((this.snapshots.at(-1)?.tick ?? 0) > correct) this.snapshots.pop();
    const snapshot = this.snapshots.at(-1) ?? this.origin;
    this.load(snapshot);
    this.eventLog.rollback(snapshot.tick);
    if (this.endTick > snapshot.tick) this.endTick = 0;
    for (let tick = snapshot.tick + 1; tick <= end; tick++) {
      this.step(tick, true);
    }
  }

  private load(snapshot: Readonly<Snapshot>): void {
    this.sim.restore(snapshot.sim);
    this.bots.restore(snapshot.bots);
  }

  private takeSnapshot(): Snapshot {
    return {
      tick: this.tick,
      sim: this.sim.save(),
      bots: this.bots.save(),
    };
  }

  private step(tick: number, play: boolean): void {
    const { sim, bots, log, used, tuning } = this;
    const confirmed = tick <= log.tick;
    if (!confirmed) {
      const last = this.snapshots.at(-1);
      if (!last || sim.curr.tick - last.tick >= tuning.snapshotTicks) {
        this.snapshots.push(this.takeSnapshot());
      }
    }
    used.reserve(tick);
    if (confirmed) used.get(tick).set(log.rows.get(tick));
    else this.predict(tick);
    const { trucks } = used;
    const mask = used.at(tick, trucks);
    for (let i = 0; i < trucks; i++) {
      const human = (mask & (1 << i)) !== 0;
      bots.setHuman(i + 1, human);
      if (human) {
        unpackCommand(used.at(tick, i), this.humans[i]);
        this.humans[i].tick = sim.curr.tick;
      }
      this.commands[i] = human ? this.humans[i] : bots.commands[i];
    }
    sim.step(this.commands);
    // AIDEV-NOTE: The bots think directly after the step. Then a snapshot needs no events of the last tick.
    bots.think(sim.curr, sim.events);
    this.keep(tick, play);
  }

  /** Each player continues with the last command, without the short presses. Only the own command is known. */
  private predict(tick: number): void {
    const { used, slot } = this;
    const { trucks } = used;
    const mask = used.at(tick - 1, trucks);
    for (let i = 0; i < trucks; i++) {
      used.put(tick, i, used.at(tick - 1, i) & ~PRESS_FLAGS);
    }
    if (mask & (1 << slot)) used.put(tick, slot, this.own[tick] ?? 0);
    used.put(tick, trucks, mask);
  }

  private keep(tick: number, play: boolean): void {
    const { sim } = this;
    if (sim.events.length > 0) this.events.set(tick, [...sim.events]);
    else this.events.delete(tick);
    if (this.endTick === 0 && winnerOf(sim.curr) !== 0) this.endTick = tick;
    if (tick % this.tuning.hashEveryTicks === 0) {
      this.hashes.set(tick, sim.hashOf(sim.save()));
    }
    if (!play) return;
    for (const event of sim.events) {
      if (this.eventLog.isNew(event, tick)) this.handlers.onEvent(event, tick);
    }
  }

  /** Reports the ticks that cannot change now. */
  private report(): void {
    const end = this.verified;
    for (let tick = this.reported + 1; tick <= end; tick++) {
      const events = this.events.get(tick);
      if (events) {
        for (const event of events) this.handlers.onConfirmedEvent(event, tick);
        this.events.delete(tick);
      }
      const hash = this.hashes.get(tick);
      if (hash !== undefined) {
        this.hashes.delete(tick);
        this.handlers.onHash(tick, hash);
      }
      if (tick === this.endTick) this.handlers.onEnd(tick);
    }
    this.reported = Math.max(this.reported, end);
    this.eventLog.forget(this.verified);
  }
}
