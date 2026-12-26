import { createLobby, RelayRoom, type RoomHost } from "@/net/relay-room";
import { type Connect, type ConnectionHandlers } from "@/net/transport";
import { nextRandom } from "@/sim/rng";

export interface LinkQuality {
  /** One direction, in ms. */
  delayMs: number;
  jitterMs: number;
}

interface Packet {
  atMs: number;
  deliver: () => void;
}

/** One room and its clients in one process, with a virtual clock. Each direction keeps its order, the same as TCP. */
export class FakeNetwork {
  nowMs = 0;
  readonly room: RelayRoom;
  readonly logs: string[] = [];
  private packets: Packet[] = [];
  private nextWakeMs = 0;
  private count = 0;
  private readonly rng = { seed: 99 };
  private readonly clients = new Map<
    string,
    {
      handlers: ConnectionHandlers;
      quality: LinkQuality;
      lastMs: number;
      closing: boolean;
    }
  >();

  constructor() {
    const host: RoomHost = {
      send: (id, data) => {
        const copy = typeof data === "string" ? data : data.slice();
        const client = this.clients.get(id);
        if (!client) return;
        this.post(client, () => {
          if (this.clients.has(id)) client.handlers.onMessage(copy);
        });
      },
      close: (id) => {
        const client = this.clients.get(id);
        if (!client) return;
        // The messages before the close still arrive.
        client.closing = true;
        this.post(client, () => {
          if (this.clients.delete(id)) client.handlers.onClose();
        });
      },
      random: () => nextRandom(this.rng),
      log: (text) => this.logs.push(text),
    };
    this.room = new RelayRoom(createLobby("TEST22", 0), host);
  }

  connect(quality: LinkQuality, onId?: (id: string) => void): Connect {
    return (_url, handlers) => {
      const id = `c${++this.count}`;
      const client = { handlers, quality, lastMs: 0, closing: false };
      const up = { quality, lastMs: 0 };
      this.clients.set(id, client);
      onId?.(id);
      this.post(client, handlers.onOpen);
      return {
        send: (data) => {
          const copy = typeof data === "string" ? data : data.slice();
          this.post(up, () => {
            if (!this.clients.has(id) || client.closing) return;
            this.room.message(id, copy, this.nowMs);
          });
        },
        close: () => {
          if (this.clients.delete(id)) this.room.disconnect(id, this.nowMs);
        },
      };
    };
  }

  /** The connection breaks. */
  cut(id: string): void {
    const client = this.clients.get(id);
    if (!this.clients.delete(id)) return;
    this.room.disconnect(id, this.nowMs);
    client?.handlers.onClose();
  }

  /** The network stops, but no side gets a close event. */
  silence(id: string): void {
    this.clients.delete(id);
  }

  /** Delivers the packets until `nowMs`, in their order. */
  advance(nowMs: number): void {
    for (;;) {
      this.packets.sort((a, b) => a.atMs - b.atMs);
      const next = this.packets[0];
      const packetMs = next ? next.atMs : Infinity;
      if (Math.min(packetMs, this.nextWakeMs) > nowMs) break;
      if (packetMs <= this.nextWakeMs) {
        this.packets.shift();
        this.nowMs = packetMs;
        next.deliver();
      } else {
        this.nowMs = this.nextWakeMs;
        this.room.wake(this.nowMs);
        this.nextWakeMs = this.nowMs + 33;
      }
    }
    this.nowMs = nowMs;
  }

  private post(
    link: { quality: LinkQuality; lastMs: number },
    deliver: () => void
  ): void {
    const { delayMs, jitterMs } = link.quality;
    const atMs = this.nowMs + delayMs + nextRandom(this.rng) * jitterMs;
    link.lastMs = Math.max(link.lastMs + 0.001, atMs);
    this.packets.push({ atMs: link.lastMs, deliver });
  }
}
