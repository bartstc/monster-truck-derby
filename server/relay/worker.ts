import net from "../../src/data/net.json";
import { PING, PONG } from "../../src/net/protocol/messages";
import {
  createCode,
  createLobby,
  type LobbyState,
  RelayRoom,
  type RoomHost,
} from "../../src/net/relay-room";

import { isAllowedOrigin, readRoute } from "./routes";

// AIDEV-NOTE: Only the parts of the Cloudflare API that this file uses. `@cloudflare/workers-types` would replace the
// types of the DOM in the full project.
interface RoomSocket extends WebSocket {
  serializeAttachment: (value: string) => void;
  deserializeAttachment: () => unknown;
}

interface RoomContext {
  storage: {
    get: (key: string) => Promise<LobbyState | undefined>;
    put: (key: string, value: LobbyState) => Promise<void>;
    deleteAll: () => Promise<void>;
    setAlarm: (timeMs: number) => Promise<void>;
  };
  acceptWebSocket: (socket: RoomSocket) => void;
  getWebSockets: () => RoomSocket[];
  setWebSocketAutoResponse: (pair: unknown) => void;
  blockConcurrencyWhile: (load: () => Promise<void>) => void;
}

interface Env {
  ROOMS: {
    idFromName: (name: string) => unknown;
    get: (id: unknown) => { fetch: (request: Request) => Promise<Response> };
  };
  LIMITER: {
    limit: (options: { key: string }) => Promise<{ success: boolean }>;
  };
}

declare const WebSocketPair: new () => { 0: RoomSocket; 1: RoomSocket };
declare const WebSocketRequestResponsePair: new (
  request: string,
  response: string
) => unknown;

const LOBBY = "lobby";
/** More than the players, because a player who returns can have an old connection for some seconds. */
const MAX_SOCKETS = net.maxPlayers * 2;

const upgrade = (client: RoomSocket): Response => {
  const init: ResponseInit & { webSocket: RoomSocket } = {
    status: 101,
    webSocket: client,
  };
  return new Response(null, init);
};

/**
 * One room. Cloudflare can remove a quiet lobby from the memory and keep its connections. Thus the lobby is in the
 * storage, and a match is only in the memory: its timer keeps the object alive.
 */
export class Room {
  private readonly sockets = new Map<string, RoomSocket>();
  private room: RelayRoom | null = null;
  private saved = "";
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly context: RoomContext) {
    context.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair(PING, PONG)
    );
    context.blockConcurrencyWhile(async () => {
      const lobby = await context.storage.get(LOBBY);
      if (!lobby) return;
      this.saved = JSON.stringify(lobby);
      this.room = this.createRoom(lobby);
      for (const socket of context.getWebSockets()) {
        this.sockets.set(String(socket.deserializeAttachment()), socket);
      }
      this.room.keepOnly([...this.sockets.keys()]);
    });
  }

  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (request.method === "POST") {
      if (this.room) return new Response(null, { status: 409 });
      const code = pathname.slice(1);
      this.room = this.createRoom(createLobby(code, Date.now()));
      await this.save();
      await this.context.storage.setAlarm(this.room.wakeMs(Date.now()));
      return new Response();
    }
    const { 0: client, 1: socket } = new WebSocketPair();
    const id = crypto.randomUUID();
    this.context.acceptWebSocket(socket);
    socket.serializeAttachment(id);
    if (this.room && this.sockets.size < MAX_SOCKETS) {
      this.sockets.set(id, socket);
    } else {
      const error = this.room ? "full" : "notFound";
      socket.send(JSON.stringify({ t: "error", error }));
      socket.close(4000, error);
    }
    return upgrade(client);
  }

  async webSocketMessage(
    socket: RoomSocket,
    data: string | ArrayBuffer
  ): Promise<void> {
    const id = String(socket.deserializeAttachment());
    if (!this.room || !this.sockets.has(id)) return;
    const message = typeof data === "string" ? data : new Uint8Array(data);
    this.room.message(id, message, Date.now());
    await this.update();
  }

  async webSocketClose(socket: RoomSocket): Promise<void> {
    const id = String(socket.deserializeAttachment());
    this.sockets.delete(id);
    try {
      // Without this answer, the browser waits a long time for its own close event.
      socket.close(1000);
    } catch {
      // The socket is already closed.
    }
    this.room?.disconnect(id, Date.now());
    await this.update();
  }

  async webSocketError(socket: RoomSocket): Promise<void> {
    await this.webSocketClose(socket);
  }

  /** Only for the end of an old lobby. */
  async alarm(): Promise<void> {
    if (!this.room) return;
    const nowMs = Date.now();
    if (this.room.playing || this.room.wake(nowMs)) {
      const idleMs = net.relay.lobbyIdleSeconds * 1000;
      await this.context.storage.setAlarm(
        this.room.playing ? nowMs + idleMs : this.room.wakeMs(nowMs)
      );
      return;
    }
    this.room = null;
    this.sockets.clear();
    await this.context.storage.deleteAll();
  }

  private createRoom(lobby: LobbyState): RelayRoom {
    const host: RoomHost = {
      send: (id, data) => {
        try {
          this.sockets.get(id)?.send(data);
        } catch {
          // The socket is closed, and `webSocketClose` comes next.
        }
      },
      close: (id, reason) => {
        this.sockets.get(id)?.close(4000, reason);
        this.sockets.delete(id);
      },
      random: Math.random,
      log: (text) => {
        console.error(`${lobby.code}: ${text}`);
      },
    };
    return new RelayRoom(lobby, host);
  }

  private async update(): Promise<void> {
    if (!this.room) return;
    if (this.room.playing) this.timer ??= setTimeout(this.tick, 0);
    else await this.save();
  }

  private readonly tick = (): void => {
    this.timer = undefined;
    if (!this.room) return;
    const nowMs = Date.now();
    if (this.room.playing) this.room.wake(nowMs);
    if (this.room.playing) {
      // From the start of this call, so that the time of the work does not delay the next batch.
      const waitMs = this.room.wakeMs(nowMs) - Date.now();
      this.timer = setTimeout(this.tick, waitMs);
    } else this.save().catch(console.error);
  };

  private async save(): Promise<void> {
    if (!this.room) return;
    const { lobby } = this.room;
    const text = JSON.stringify(lobby);
    if (text === this.saved) return;
    this.saved = text;
    await this.context.storage.put(LOBBY, lobby);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get("Origin");
    const { pathname } = new URL(request.url);
    const route = readRoute(request.method, pathname);
    if (!route) return new Response(null, { status: 404 });
    if (!origin || !isAllowedOrigin(origin)) {
      return new Response(null, { status: 403 });
    }
    // AIDEV-NOTE: One address cannot use the full free quota with new rooms. Cloudflare counts, and we store no address.
    const key = request.headers.get("CF-Connecting-IP") ?? "";
    if (!(await env.LIMITER.limit({ key })).success) {
      return new Response(null, { status: 429 });
    }
    const roomOf = (code: string) => env.ROOMS.get(env.ROOMS.idFromName(code));
    if (route.t === "join") {
      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response(null, { status: 426 });
      }
      return roomOf(route.code).fetch(request);
    }
    // Two equal codes are very rare, so some attempts are enough.
    for (let i = 0; i < 3; i++) {
      const code = createCode(Math.random);
      const url = `https://room/${code}`;
      const made = await roomOf(code).fetch(
        new Request(url, { method: "POST" })
      );
      if (!made.ok) continue;
      return Response.json(
        { code },
        { headers: { "Access-Control-Allow-Origin": origin } }
      );
    }
    return new Response(null, { status: 503 });
  },
};
