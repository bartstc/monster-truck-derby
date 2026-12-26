// The JSON messages of the room. The messages of a running match are in `binary.ts`.
import {
  type RoomError,
  type RoomInfo,
  type RoomSetup,
} from "../../types/room";

/** Plain text, not JSON, so that a host can answer without a start of the room. */
export const PING = "ping";
export const PONG = "pong";

/** One truck of a match. The index is the id of the truck - 1. */
export interface MatchSlot {
  /** The id of the player, or 0 for a bot. */
  player: number;
  name: string;
  /** Empty for a bot: each browser selects the same type from the seed. */
  truck: string;
}

export interface MatchStart {
  seed: number;
  setup: RoomSetup;
  slots: MatchSlot[];
}

export type ClientMessage =
  | {
      t: "hello";
      /** A secret of the browser tab. With it, a player gets the same truck after a lost connection. */
      token: string;
      build: string;
      name: string;
      truck: string;
      /** The last confirmed tick that the client has, or 0. */
      tick: number;
    }
  | { t: "me"; name: string; truck: string; ready: boolean }
  | { t: "setup"; setup: RoomSetup }
  | { t: "start" }
  /** The round trip that the client measured with `PING`. */
  | { t: "rtt"; ms: number }
  /** True: a bot drives. False: the player is back, and the client has all ticks. */
  | { t: "away"; away: boolean }
  /** The client shows the results. */
  | { t: "done" };

export type ServerMessage =
  | { t: "welcome"; you: number }
  | { t: "room"; room: RoomInfo }
  /** `away`: a bot drives until the client says that it is back. */
  | { t: "start"; match: MatchStart; away: boolean }
  /** The state of this client was different from the others, so it must calculate the match again. */
  | { t: "resync" }
  /** The relay sends no more ticks. */
  | { t: "end" }
  | { t: "error"; error: RoomError };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const parse = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

const isText = (value: unknown, max: number): value is string =>
  typeof value === "string" && value.length <= max;

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

const isDifficulty = (value: unknown): value is RoomSetup["difficulty"] =>
  value === "easy" || value === "normal" || value === "hard";

const readSetup = (value: unknown): RoomSetup | null => {
  if (!isObject(value)) return null;
  const { arena, maxHp, difficulty, bots } = value;
  if (!isText(arena, 20) || !isCount(maxHp) || maxHp === 0) return null;
  if (!isDifficulty(difficulty) || typeof bots !== "boolean") return null;
  return { arena, maxHp, difficulty, bots };
};

/** Null for a message that is not correct. The relay does not trust a client. */
export const readClientMessage = (text: string): ClientMessage | null => {
  const m = parse(text);
  if (!isObject(m)) return null;
  switch (m.t) {
    case "hello": {
      const { token, build, name, truck, tick } = m;
      if (!isText(token, 64) || token.length < 16) return null;
      if (!isText(build, 64) || !isText(name, 40)) return null;
      if (!isText(truck, 30) || !isCount(tick)) return null;
      return { t: "hello", token, build, name, truck, tick };
    }
    case "me": {
      const { name, truck, ready } = m;
      if (!isText(name, 40) || !isText(truck, 30)) return null;
      if (typeof ready !== "boolean") return null;
      return { t: "me", name, truck, ready };
    }
    case "setup": {
      const setup = readSetup(m.setup);
      return setup && { t: "setup", setup };
    }
    case "rtt":
      return isCount(m.ms) ? { t: "rtt", ms: m.ms } : null;
    case "away":
      return typeof m.away === "boolean" ? { t: "away", away: m.away } : null;
    case "start":
      return { t: "start" };
    case "done":
      return { t: "done" };
    default:
      return null;
  }
};

/** The client trusts the relay of its own project, so this checks only the envelope. */
export const readServerMessage = (text: string): ServerMessage | null => {
  const m = parse(text);
  return isObject(m) && typeof m.t === "string"
    ? // The type of the envelope is the contract with the relay.
      (m as unknown as ServerMessage)
    : null;
};
