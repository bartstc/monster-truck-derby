import net from "../data/net.json";
import { type RoomError, type RoomSetup } from "../types/room";

import { decodeInput, encodeConfirm } from "./protocol/binary";
import {
  type ClientMessage,
  type MatchStart,
  PING,
  PONG,
  readClientMessage,
  type ServerMessage,
} from "./protocol/messages";
import { RelayMatch, type Seat } from "./relay-match";

/** What a host gives to a room. Each host (Cloudflare, Node) has its own small version. */
export interface RoomHost {
  send: (connection: string, data: string | Uint8Array) => void;
  /** After this call, the room does not know the connection. */
  close: (connection: string, reason: string) => void;
  /** A number in [0, 1). */
  random: () => number;
  log: (text: string) => void;
}

interface Member {
  id: number;
  token: string;
  name: string;
  truck: string;
  ready: boolean;
  pingMs: number;
  /** Null while the player has no connection. Only a running match keeps such a player. */
  connection: string | null;
}

/** The complete state of a lobby, as plain JSON. A host can write it to its storage. */
export interface LobbyState {
  code: string;
  /** The build of the first player. The others need the same one, because each browser calculates the match. */
  build: string;
  nextId: number;
  setup: RoomSetup;
  members: Member[];
  /** The time of the last action of a player. */
  activeMs: number;
}

export const createLobby = (code: string, nowMs: number): LobbyState => ({
  code,
  build: "",
  nextId: 1,
  setup: {
    arena: net.arenas[0],
    maxHp: 2000,
    difficulty: "normal",
    bots: true,
  },
  members: [],
  activeMs: nowMs,
});

/** Codes without letters and digits that look the same. */
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;

export const createCode = (random: () => number): string =>
  Array.from(
    { length: 6 },
    () => CODE_LETTERS[Math.floor(random() * CODE_LETTERS.length)]
  ).join("");

/** The pixel font has only these characters. */
const cleanName = (name: string, id: number): string =>
  name
    .replace(/[^A-Za-z0-9 ]/g, "")
    .trim()
    .slice(0, net.nameLength) || `Player ${id}`;

/**
 * The rules of one room: the lobby, the start of a match, and the connections. It is plain TypeScript without a server
 * API, so each host can run it. The host calls `message`, `disconnect` and `wake`, and `wakeMs` says when to wake.
 */
export class RelayRoom {
  private match: RelayMatch | null = null;
  private start: MatchStart | null = null;
  /** A majority shows the results. The match ends at this time, so that the others can also finish. */
  private endMs = Infinity;
  /** The connections that get each new batch. */
  private readonly live = new Set<string>();
  private readonly rates = new Map<string, { fromMs: number; count: number }>();

  constructor(
    readonly lobby: LobbyState,
    private readonly host: RoomHost
  ) {}

  get playing(): boolean {
    return this.match !== null;
  }

  /** The time of the next `wake`. */
  wakeMs(nowMs: number): number {
    return this.match
      ? nowMs + net.relay.batchMs
      : this.lobby.activeMs + net.relay.lobbyIdleSeconds * 1000;
  }

  /** Confirms ticks in a match. In a lobby, returns false when the room is too old, and then it is closed. */
  wake(nowMs: number): boolean {
    if (this.match) {
      this.runMatch(this.match, nowMs);
      return true;
    }
    if (nowMs < this.wakeMs(nowMs)) return true;
    for (const { connection } of [...this.lobby.members]) {
      if (connection) this.refuse(connection, "closed");
    }
    this.lobby.members = [];
    return false;
  }

  message(connection: string, data: string | Uint8Array, nowMs: number): void {
    if (data.length > net.relay.maxMessageBytes) {
      this.drop(connection, "size", nowMs);
      return;
    }
    if (this.tooFast(connection, nowMs)) {
      this.drop(connection, "rate", nowMs);
      return;
    }
    const member = this.memberOf(connection);
    if (typeof data !== "string") {
      if (member) this.input(member, data, nowMs);
      return;
    }
    if (data === PING) {
      this.host.send(connection, PONG);
      return;
    }
    const message = readClientMessage(data);
    if (!message) return;
    this.lobby.activeMs = nowMs;
    if (message.t === "hello") this.hello(connection, message, nowMs);
    else if (member) this.act(member, message, nowMs);
  }

  /** After a restart of the host, only these connections exist. */
  keepOnly(connections: readonly string[]): void {
    for (const member of this.lobby.members) {
      const { connection } = member;
      if (connection && !connections.includes(connection)) {
        member.connection = null;
      }
    }
    this.removeAbsent();
  }

  disconnect(connection: string, nowMs: number): void {
    this.live.delete(connection);
    this.rates.delete(connection);
    const member = this.memberOf(connection);
    if (!member) return;
    member.connection = null;
    const seat = this.seatOf(member);
    if (this.match && seat) this.match.disconnect(seat);
    else this.removeAbsent();
    // Without players, the match has no purpose.
    if (this.lobby.members.every((m) => m.connection === null)) {
      this.endMatch(nowMs);
    }
    this.sendRoom();
  }

  private hello(
    connection: string,
    message: Extract<ClientMessage, { t: "hello" }>,
    nowMs: number
  ): void {
    const { members } = this.lobby;
    if (this.memberOf(connection)) return;
    if (members.length === 0) this.lobby.build = message.build;
    if (message.build !== this.lobby.build) {
      this.refuse(connection, "build");
      return;
    }
    const known = members.find((m) => m.token === message.token);
    if (known) {
      // The old connection can be open, because the relay finds a broken one late.
      const old = known.connection;
      if (old) {
        this.live.delete(old);
        this.host.close(old, "replaced");
      }
      known.connection = connection;
      this.send(connection, { t: "welcome", you: known.id });
      this.sendRoom();
      this.resume(known, connection, message.tick, nowMs);
      return;
    }
    if (this.match) {
      this.refuse(connection, "playing");
      return;
    }
    if (members.length >= net.maxPlayers) {
      this.refuse(connection, "full");
      return;
    }
    const id = this.lobby.nextId++;
    members.push({
      id,
      token: message.token,
      name: cleanName(message.name, id),
      truck: message.truck,
      ready: false,
      pingMs: 0,
      connection,
    });
    this.send(connection, { t: "welcome", you: id });
    this.sendRoom();
  }

  /** Sends the match to a player who returns: the start, and then all ticks that the client does not have. */
  private resume(
    member: Member,
    connection: string,
    tick: number,
    nowMs: number
  ): void {
    const seat = this.seatOf(member);
    if (!this.match || !this.start || !seat) return;
    this.match.reconnect(seat, nowMs);
    this.send(connection, { t: "start", match: this.start, away: true });
    this.sendTicks(
      this.match,
      seat,
      connection,
      Math.min(tick, this.match.tick)
    );
    this.live.add(connection);
  }

  private act(
    member: Member,
    message: Exclude<ClientMessage, { t: "hello" }>,
    nowMs: number
  ): void {
    const isHost = member.id === this.hostId;
    const seat = this.seatOf(member);
    switch (message.t) {
      case "me":
        if (this.match) return;
        member.name = cleanName(message.name, member.id);
        member.truck = message.truck;
        member.ready = message.ready;
        this.sendRoom();
        return;
      case "setup":
        if (this.match || !isHost) return;
        if (!net.arenas.includes(message.setup.arena)) return;
        this.lobby.setup = message.setup;
        this.sendRoom();
        return;
      case "rtt":
        member.pingMs = message.ms;
        this.sendRoom();
        return;
      case "start":
        if (isHost && !this.match) this.startMatch(nowMs);
        return;
      case "away":
        if (this.match && seat) this.match.setAway(seat, message.away, nowMs);
        return;
      case "done":
        if (this.match && seat) this.done(this.match, seat, nowMs);
    }
  }

  private startMatch(nowMs: number): void {
    const { members, setup } = this.lobby;
    // The host does not need to be ready, because Start says it.
    const waiting = members.some((m) => !m.ready && m.id !== this.hostId);
    if (members.length < net.minPlayers || waiting) return;
    const slots = members.map(({ id, name, truck }) => ({
      player: id,
      name,
      truck,
    }));
    while (setup.bots && slots.length < net.maxPlayers) {
      slots.push({ player: 0, name: `Bot ${slots.length + 1}`, truck: "" });
    }
    this.start = {
      seed: Math.floor(this.host.random() * 0x7fffffff),
      setup,
      slots,
    };
    this.match = new RelayMatch(
      slots.map((s) => s.player),
      nowMs + net.relay.loadMs,
      net.relay
    );
    this.endMs = Infinity;
    this.sendAll({ t: "start", match: this.start, away: false });
    for (const { connection } of members) {
      if (connection) this.live.add(connection);
    }
    this.sendRoom();
  }

  private runMatch(match: RelayMatch, nowMs: number): void {
    const before = match.tick;
    if (match.advance(nowMs) > 0) {
      for (const member of this.lobby.members) {
        const seat = this.seatOf(member);
        if (!seat || !member.connection) continue;
        if (!this.live.has(member.connection)) continue;
        this.sendTicks(match, seat, member.connection, before);
      }
    }
    if (match.finished || nowMs >= this.endMs) {
      this.endMatch(nowMs);
      this.sendRoom();
    }
  }

  private sendTicks(
    match: RelayMatch,
    { echoSentMs, echoArrival }: Readonly<Seat>,
    connection: string,
    after: number
  ): void {
    const ticks = match.tick - after;
    if (ticks <= 0) return;
    const records = match.recordsAfter(after);
    this.host.send(
      connection,
      encodeConfirm({
        firstTick: after + 1,
        ticks,
        echoSentMs,
        echoArrival,
        records,
      })
    );
  }

  private input(member: Member, data: Uint8Array, nowMs: number): void {
    const message = decodeInput(data);
    const seat = this.seatOf(member);
    if (!message) return;
    if (!seat || !this.match) {
      // The host lost the match with its memory, or the match ended a moment ago. The client must stop.
      this.sendRoom();
      return;
    }
    this.match.input(seat, message, nowMs);
    const { hashTick, hash } = message;
    const wrong = this.match.addHash(seat, hashTick, hash, net.hashEveryTicks);
    for (const other of wrong) this.mismatch(other, hashTick, nowMs);
  }

  /** The first time, the client calculates the match again. The second time, the browser is not compatible. */
  private mismatch(seat: Seat, tick: number, nowMs: number): void {
    // A client can send some hashes before it gets the first message.
    const { members } = this.lobby;
    const connection = members.find((m) => m.id === seat.player)?.connection;
    if (!connection || seat.away || seat.excluded) return;
    seat.mismatches += 1;
    this.host.log(`Different state: player ${seat.player}, tick ${tick}`);
    this.match?.setAway(seat, true, nowMs);
    if (seat.mismatches > 1) {
      seat.excluded = true;
      this.send(connection, { t: "error", error: "mismatch" });
    } else this.send(connection, { t: "resync" });
  }

  private done(match: RelayMatch, seat: Seat, nowMs: number): void {
    seat.done = true;
    const present = match.seats.filter((s) => s.player > 0 && s.connected);
    const done = present.filter((s) => s.done);
    if (this.endMs === Infinity && done.length * 2 > present.length) {
      this.endMs = nowMs + net.relay.endGraceSeconds * 1000;
    }
    if (done.length === present.length) this.endMs = nowMs;
  }

  /** The room is a lobby again, for a rematch. */
  private endMatch(nowMs: number): void {
    if (!this.match) return;
    this.sendAll({ t: "end" });
    this.match = null;
    this.start = null;
    this.live.clear();
    this.lobby.activeMs = nowMs;
    for (const member of this.lobby.members) member.ready = false;
    this.removeAbsent();
  }

  private removeAbsent(): void {
    this.lobby.members = this.lobby.members.filter(
      (m) => m.connection !== null
    );
  }

  /** The first player with a connection. When the host leaves, the next player is the host. */
  private get hostId(): number {
    return this.lobby.members.find((m) => m.connection !== null)?.id ?? 0;
  }

  private memberOf(connection: string): Member | undefined {
    return this.lobby.members.find((m) => m.connection === connection);
  }

  private seatOf(member: Readonly<Member>): Seat | undefined {
    return this.match?.seats.find((s) => s.player === member.id);
  }

  private tooFast(connection: string, nowMs: number): boolean {
    const rate = this.rates.get(connection);
    if (!rate || nowMs - rate.fromMs >= 1000) {
      this.rates.set(connection, { fromMs: nowMs, count: 1 });
      return false;
    }
    rate.count += 1;
    return rate.count > net.relay.maxMessagesPerSecond;
  }

  private drop(connection: string, reason: string, nowMs: number): void {
    this.host.log(`Closed a connection: ${reason}`);
    this.disconnect(connection, nowMs);
    this.host.close(connection, reason);
  }

  private refuse(connection: string, error: RoomError): void {
    this.send(connection, { t: "error", error });
    this.host.close(connection, error);
  }

  private sendRoom(): void {
    const { code, setup, members } = this.lobby;
    this.sendAll({
      t: "room",
      room: {
        code,
        setup,
        hostId: this.hostId,
        playing: this.playing,
        players: members.map(({ id, name, truck, ready, pingMs }) => ({
          id,
          name,
          truck,
          ready,
          pingMs,
        })),
      },
    });
  }

  private sendAll(message: ServerMessage): void {
    for (const { connection } of this.lobby.members) {
      if (connection) this.send(connection, message);
    }
  }

  private send(connection: string, message: ServerMessage): void {
    this.host.send(connection, JSON.stringify(message));
  }
}
