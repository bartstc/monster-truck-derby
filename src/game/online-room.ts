import net from "@/data/net.json";
import { type ClientMatch, RoomClient } from "@/net/room-client";
import { connectWebSocket } from "@/net/transport";
import { type RoomError, type RoomSetup } from "@/types/room";
import { useOnlineStore } from "@/ui/stores/online-store";
import { useScreenStore } from "@/ui/stores/screen-store";
import { useSetupStore } from "@/ui/stores/setup-store";

const UPDATE_MS = 250;
const TOKEN_KEY = "monster-truck-derby-token";
const ROOM_KEY = "monster-truck-derby-room";

/** The one setting that selects the server. Without it, the menu has no online mode. */
const relayUrl =
  import.meta.env.VITE_RELAY_URL ??
  (import.meta.env.DEV ? "http://localhost:8787" : "");
const build = import.meta.env.VITE_BUILD_ID ?? "dev";

export const onlineEnabled = relayUrl !== "";

/** A match of the room, for `Game`. The game reads the two flags in each frame. */
export interface OnlineMatch {
  client: RoomClient;
  match: ClientMatch;
  /** The relay sends no more ticks. */
  ended: boolean;
  /** The state of the sim is wrong, so the sim must start again. */
  resync: boolean;
}

let client: RoomClient | null = null;
let timer = 0;
let current: OnlineMatch | null = null;
let unsubscribeTruck: (() => void) | null = null;

/** Null when the next match is offline. */
export const getOnlineMatch = (): OnlineMatch | null => current;

/** The secret of this browser tab. After a reload, the player gets the same truck. */
const readToken = (): string => {
  const saved = sessionStorage.getItem(TOKEN_KEY);
  if (saved) return saved;
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const token = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
  sessionStorage.setItem(TOKEN_KEY, token);
  return token;
};

/** The address of the page is also the share link. */
const writeAddress = (code: string | null): void => {
  const url = new URL(window.location.href);
  if (code) url.searchParams.set("room", code);
  else url.searchParams.delete("room");
  window.history.replaceState(null, "", url);
};

const readProfile = () => ({
  name: useOnlineStore.getState().name,
  truck: useSetupStore.getState().truckType,
});

const isReady = (): boolean => {
  const { room, you } = useOnlineStore.getState();
  return room?.players.find((player) => player.id === you)?.ready ?? false;
};

const disconnect = (error: RoomError | null): void => {
  client?.close();
  client = null;
  current = null;
  window.clearInterval(timer);
  unsubscribeTruck?.();
  unsubscribeTruck = null;
  sessionStorage.removeItem(ROOM_KEY);
  writeAddress(null);
  useOnlineStore.setState({
    joining: false,
    connected: false,
    room: null,
    error,
  });
};

export const leaveRoom = (): void => disconnect(null);

export const joinRoom = (text: string): void => {
  const code = text.trim().toUpperCase();
  if (client || code === "") return;
  useOnlineStore.setState({ open: true, joining: true, error: null, code });
  const url = `${relayUrl.replace(/^http/, "ws")}/rooms/${encodeURIComponent(code)}`;
  const joined = new RoomClient(
    {
      url,
      build,
      token: readToken(),
      profile: readProfile(),
      tuning: net,
      connect: connectWebSocket,
      nowMs: () => performance.now(),
    },
    {
      onRoom: (room, you) => {
        if (!useOnlineStore.getState().room) {
          sessionStorage.setItem(ROOM_KEY, room.code);
          writeAddress(room.code);
        }
        useOnlineStore.setState({ room, you, joining: false });
      },
      onMatch: (match) => {
        current = { client: joined, match, ended: false, resync: false };
        useOnlineStore.setState({ error: null });
        useScreenStore.getState().goTo("match");
      },
      onMatchEnd: () => {
        if (current) current.ended = true;
      },
      onResync: () => {
        if (current) current.resync = true;
      },
      onError: (error) => {
        // The match continues, and a bot drives the truck of this player.
        if (error === "mismatch") {
          useOnlineStore.setState({ error });
          return;
        }
        disconnect(error);
        const { screen, goTo } = useScreenStore.getState();
        if (screen === "match") goTo("menu");
      },
      onConnected: (connected) => useOnlineStore.setState({ connected }),
    }
  );
  client = joined;
  timer = window.setInterval(() => joined.update(), UPDATE_MS);
  unsubscribeTruck = useSetupStore.subscribe((setup, before) => {
    if (setup.truckType === before.truckType) return;
    joined.setProfile(readProfile(), isReady());
  });
};

const readCode = (value: unknown): string | null =>
  typeof value === "object" &&
  value !== null &&
  "code" in value &&
  typeof value.code === "string"
    ? value.code
    : null;

export const createRoom = async (): Promise<void> => {
  if (client || useOnlineStore.getState().joining) return;
  useOnlineStore.setState({ joining: true, error: null });
  try {
    const response = await fetch(`${relayUrl}/rooms`, { method: "POST" });
    const code = response.ok ? readCode(await response.json()) : null;
    // The player closed the panel during the request.
    if (!useOnlineStore.getState().joining) return;
    if (code) {
      joinRoom(code);
      return;
    }
  } catch (error) {
    console.error(error);
  }
  useOnlineStore.setState({ joining: false, error: "unreachable" });
};

export const setReady = (ready: boolean): void =>
  client?.setProfile(readProfile(), ready);

export const setRoomSetup = (setup: RoomSetup): void => client?.setSetup(setup);

export const startRoomMatch = (): void => client?.startMatch();

/** A share link opens the panel. After a reload, the player comes back to the same room immediately. */
export const openRoomFromAddress = (): void => {
  const code = new URLSearchParams(window.location.search).get("room");
  if (!onlineEnabled || !code || client) return;
  if (sessionStorage.getItem(ROOM_KEY) === code) joinRoom(code);
  else useOnlineStore.setState({ open: true, code: code.toUpperCase() });
};
