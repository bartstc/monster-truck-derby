import { type RoomError, type RoomInfo, type RoomSetup } from "@/types/room";

import { ConfirmedLog } from "./confirmed-log";
import {
  decodeConfirm,
  encodeInput,
  type PackedCommand,
} from "./protocol/binary";
import {
  type ClientMessage,
  type MatchStart,
  PING,
  PONG,
  readServerMessage,
} from "./protocol/messages";
import { TickClock, type TickClockTuning } from "./tick-clock";
import { type Connect, type Connection } from "./transport";

const RETRY_MS = 1500;
/** The relay keeps the truck of a player for the full match, but nobody waits longer than this. */
const GIVE_UP_MS = 60_000;
const PING_MS = 10_000;
/** A network can stop without a close event. A match has 30 messages each second, and a lobby has the pings. */
const SILENT_MS = 5000;
const PAUSE_MS = 2000;
const SILENT_LOBBY_MS = 2.5 * PING_MS;

export interface Profile {
  name: string;
  truck: string;
}

export interface RoomClientOptions {
  /** `ws://` or `wss://`, with the code of the room. */
  url: string;
  build: string;
  /** Refer to the `hello` message. */
  token: string;
  profile: Profile;
  tuning: TickClockTuning & { heartbeatMs: number };
  connect: Connect;
  nowMs: () => number;
}

export interface RoomClientHandlers {
  /** The room changed. `you` is the id of this player. */
  onRoom: (room: RoomInfo, you: number) => void;
  onMatch: (match: ClientMatch) => void;
  /** The relay sends no more ticks. The room is a lobby again. */
  onMatchEnd: (match: ClientMatch) => void;
  onResync: () => void;
  /** With `mismatch`, a bot drives the truck, but the match continues. After the others, the room is closed. */
  onError: (error: RoomError) => void;
  /** The connection opens or closes. */
  onConnected: (connected: boolean) => void;
}

/** One match, from its start until its end. It continues after a lost connection. */
export interface ClientMatch {
  start: MatchStart;
  /** The index of the truck of this player. */
  slot: number;
  log: ConfirmedLog;
  clock: TickClock;
}

/** The connection of this browser to one room. It has no rules: the relay decides. */
export class RoomClient {
  private connection: Connection | null = null;
  private open = false;
  private closed = false;
  private you = 0;
  private profile: Profile;
  private match: ClientMatch | null = null;
  /** The relay lets this player drive. After each new connection, a bot drives first. */
  private present = true;
  private command: PackedCommand = 0;
  private commandTick = 0;
  private hashTick = 0;
  private hash = 0;
  private lastInputMs = 0;
  private lastPingMs = -Infinity;
  private pingSentMs = 0;
  private rttMs = 0;
  private lostMs: number | null = null;
  private retryMs = 0;
  private heardMs = 0;
  private updateMs = 0;

  constructor(
    private readonly options: RoomClientOptions,
    private readonly handlers: RoomClientHandlers
  ) {
    this.profile = options.profile;
    this.connect();
  }

  /** Call it at least each 250 ms. It sends the heartbeats and opens a lost connection again. */
  update(): void {
    const nowMs = this.options.nowMs();
    if (this.closed) return;
    // The browser stood still, so the messages of that time still wait.
    if (nowMs - this.updateMs > PAUSE_MS) this.heardMs = nowMs;
    this.updateMs = nowMs;
    const silentMs = this.match || !this.open ? SILENT_MS : SILENT_LOBBY_MS;
    if (this.connection && nowMs - this.heardMs > silentMs) {
      this.connection.close();
      this.lose();
      return;
    }
    if (this.lostMs !== null) {
      if (nowMs - this.lostMs > GIVE_UP_MS) this.fail("closed");
      else if (!this.connection && nowMs >= this.retryMs) this.connect();
      return;
    }
    if (!this.open) return;
    if (this.match) {
      if (nowMs - this.lastInputMs >= this.options.tuning.heartbeatMs) {
        this.sendInput();
      }
    } else if (nowMs - this.lastPingMs >= PING_MS) {
      this.lastPingMs = nowMs;
      this.pingSentMs = nowMs;
      this.connection?.send(PING);
    }
  }

  setProfile(profile: Profile, ready: boolean): void {
    this.profile = profile;
    this.send({ t: "me", ...profile, ready });
  }

  setSetup(setup: RoomSetup): void {
    this.send({ t: "setup", setup });
  }

  startMatch(): void {
    this.send({ t: "start" });
  }

  /** The player drives from `tick` with this command. */
  setCommand(tick: number, command: PackedCommand): void {
    this.commandTick = tick;
    this.command = command;
    this.sendInput();
  }

  /** The heartbeat brings the hash to the relay. */
  setHash(tick: number, hash: number): void {
    this.hashTick = tick;
    this.hash = hash;
  }

  /** False when nobody looks at the match, or while the sim calculates old ticks. Then a bot drives. */
  setPresent(present: boolean): void {
    if (present === this.present || !this.open || !this.match) return;
    this.present = present;
    this.send({ t: "away", away: !present });
    if (present) this.sendInput();
  }

  matchDone(): void {
    this.send({ t: "done" });
  }

  close(): void {
    this.closed = true;
    this.open = false;
    this.connection?.close();
    this.connection = null;
  }

  private connect(): void {
    this.heardMs = this.options.nowMs();
    this.connection = this.options.connect(this.options.url, {
      onOpen: () => {
        this.open = true;
        this.send({
          t: "hello",
          token: this.options.token,
          build: this.options.build,
          ...this.profile,
          tick: this.match?.log.tick ?? 0,
        });
      },
      onMessage: (data) => {
        this.heardMs = this.options.nowMs();
        if (typeof data === "string") this.readText(data);
        else this.readTicks(data);
      },
      onClose: () => {
        this.lose();
      },
    });
  }

  private lose(): void {
    if (this.closed) return;
    const nowMs = this.options.nowMs();
    this.connection = null;
    this.open = false;
    this.lostMs ??= nowMs;
    this.retryMs = nowMs + RETRY_MS;
    this.handlers.onConnected(false);
  }

  private readTicks(data: Uint8Array): void {
    const message = decodeConfirm(data);
    if (!message || !this.match) return;
    this.match.clock.sample(message.echoSentMs, message.echoArrival);
    if (this.match.log.add(message)) return;
    // A tick is missing. A new connection gets all ticks after the last one.
    this.connection?.close();
    this.lose();
  }

  private readText(data: string): void {
    if (data === PONG) {
      const rttMs = Math.round(this.options.nowMs() - this.pingSentMs);
      if (this.rttMs !== 0 && Math.abs(rttMs - this.rttMs) < 20) return;
      this.rttMs = rttMs;
      this.send({ t: "rtt", ms: rttMs });
      return;
    }
    const message = readServerMessage(data);
    if (!message) return;
    switch (message.t) {
      case "welcome":
        this.you = message.you;
        this.lostMs = null;
        this.lastPingMs = -Infinity;
        this.rttMs = 0;
        this.handlers.onConnected(true);
        return;
      case "room":
        // The relay ended the match while this browser had no connection.
        if (this.match && !message.room.playing) this.endMatch();
        this.handlers.onRoom(message.room, this.you);
        return;
      case "start":
        this.present = !message.away;
        this.startOrContinue(message.match);
        return;
      case "resync":
        this.present = false;
        this.handlers.onResync();
        return;
      case "end":
        this.endMatch();
        return;
      case "error":
        if (message.error === "mismatch") this.handlers.onError(message.error);
        else this.fail(message.error);
    }
  }

  private startOrContinue(start: MatchStart): void {
    const { tuning } = this.options;
    if (this.match?.start.seed === start.seed) return;
    this.command = 0;
    this.commandTick = 0;
    this.hashTick = 0;
    this.match = {
      start,
      slot: start.slots.findIndex((s) => s.player === this.you),
      log: new ConfirmedLog(start.slots.length),
      clock: new TickClock(tuning),
    };
    this.sendInput();
    this.handlers.onMatch(this.match);
  }

  private endMatch(): void {
    const { match } = this;
    if (!match) return;
    this.match = null;
    this.handlers.onMatchEnd(match);
  }

  private fail(error: RoomError): void {
    this.close();
    this.handlers.onError(error);
  }

  private sendInput(): void {
    const nowMs = this.options.nowMs();
    this.lastInputMs = nowMs;
    this.connection?.send(
      encodeInput({
        tick: this.commandTick,
        command: this.command,
        sentMs: Math.round(nowMs),
        hashTick: this.hashTick,
        hash: this.hash,
      })
    );
    this.hashTick = 0;
  }

  private send(message: ClientMessage): void {
    if (this.open) this.connection?.send(JSON.stringify(message));
  }
}
