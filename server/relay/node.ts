import { createServer } from "node:http";
import { type AddressInfo } from "node:net";

import { type WebSocket, WebSocketServer } from "ws";

import net from "../../src/data/net.json";
import {
  createCode,
  createLobby,
  RelayRoom,
  type RoomHost,
} from "../../src/net/relay-room";

import { isAllowedOrigin, readRoute } from "./routes";

const MAX_ROOMS = 200;

/** One room in the memory of the process, with its connections and its timer. */
class NodeRoom {
  private readonly sockets = new Map<string, WebSocket>();
  private readonly room: RelayRoom;
  private timer: NodeJS.Timeout | undefined;
  private nextId = 1;

  constructor(
    code: string,
    private readonly onClosed: () => void
  ) {
    const host: RoomHost = {
      send: (id, data) => this.sockets.get(id)?.send(data),
      close: (id, reason) => {
        this.sockets.get(id)?.close(4000, reason);
        this.sockets.delete(id);
      },
      random: Math.random,
      log: (text) => {
        console.error(`${code}: ${text}`);
      },
    };
    this.room = new RelayRoom(createLobby(code, Date.now()), host);
    this.schedule();
  }

  add(socket: WebSocket): void {
    const id = String(this.nextId++);
    this.sockets.set(id, socket);
    socket.on("message", (data: Buffer, isBinary: boolean) => {
      if (!this.sockets.has(id)) return;
      const text = isBinary ? data : data.toString("utf8");
      const before = this.room.playing;
      this.room.message(id, text, Date.now());
      if (this.room.playing !== before) this.schedule();
    });
    socket.on("close", () => {
      this.sockets.delete(id);
      this.room.disconnect(id, Date.now());
    });
    socket.on("error", () => {
      socket.terminate();
    });
  }

  dispose(): void {
    clearTimeout(this.timer);
    for (const socket of this.sockets.values()) socket.terminate();
  }

  private schedule(): void {
    clearTimeout(this.timer);
    const nowMs = Date.now();
    this.timer = setTimeout(
      () => {
        if (this.room.wake(Date.now())) this.schedule();
        else this.onClosed();
      },
      this.room.wakeMs(nowMs) - nowMs
    );
  }
}

export interface NodeRelay {
  port: number;
  close: () => void;
}

/** The relay as a normal Node server: for the development, and for each host that runs Node. */
export const startNodeRelay = (port: number): Promise<NodeRelay> => {
  const rooms = new Map<string, NodeRoom>();
  const server = createServer((request, response) => {
    const { origin } = request.headers;
    const route = readRoute(request.method ?? "", request.url ?? "");
    if (route?.t !== "create" || !isAllowedOrigin(origin)) {
      response.writeHead(route ? 403 : 404).end();
      return;
    }
    response.setHeader("Access-Control-Allow-Origin", origin ?? "");
    if (rooms.size >= MAX_ROOMS) {
      response.writeHead(503).end();
      return;
    }
    let code = createCode(Math.random);
    while (rooms.has(code)) code = createCode(Math.random);
    rooms.set(code, new NodeRoom(code, () => rooms.delete(code)));
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ code }));
  });
  const sockets = new WebSocketServer({
    noServer: true,
    maxPayload: net.relay.maxMessageBytes,
  });
  server.on("upgrade", (request, socket, head) => {
    const route = readRoute("GET", request.url ?? "");
    if (route?.t !== "join" || !isAllowedOrigin(request.headers.origin)) {
      socket.destroy();
      return;
    }
    sockets.handleUpgrade(request, socket, head, (client) => {
      const room = rooms.get(route.code);
      if (room) {
        room.add(client);
        return;
      }
      client.send(JSON.stringify({ t: "error", error: "notFound" }));
      client.close(4000, "notFound");
    });
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, () => {
      const address = server.address() as AddressInfo;
      resolve({
        port: address.port,
        close: () => {
          for (const room of rooms.values()) room.dispose();
          sockets.close();
          server.close();
        },
      });
    });
  });
};
