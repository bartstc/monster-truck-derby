// The room of an online match. The relay, the game and the lobby use these types.

/** The options of the host. */
export interface RoomSetup {
  arena: string;
  maxHp: number;
  difficulty: "easy" | "normal" | "hard";
  /** Bots drive the trucks without a player, up to the maximum of the room. */
  bots: boolean;
}

export interface RoomPlayer {
  id: number;
  name: string;
  truck: string;
  ready: boolean;
  /** The round trip to the relay in ms, or 0 without a measurement. */
  pingMs: number;
}

export interface RoomInfo {
  code: string;
  hostId: number;
  setup: RoomSetup;
  players: RoomPlayer[];
  /** A match runs. */
  playing: boolean;
}

export type RoomError =
  "notFound" | "full" | "playing" | "build" | "closed" | "mismatch" | "limit";
