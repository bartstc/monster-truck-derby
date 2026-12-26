import { create } from "zustand";
import { persist } from "zustand/middleware";

import { type RoomError, type RoomInfo } from "@/types/room";

interface OnlineStore {
  /** The menu shows the online panel in place of the match setup. */
  open: boolean;
  /** The name of the player. The browser keeps it. */
  name: string;
  /** The code in the text field. A share link fills it. */
  code: string;
  /** The browser waits for the first answer of the room. */
  joining: boolean;
  /** The connection to the relay is open. */
  connected: boolean;
  room: RoomInfo | null;
  /** The id of this player in the room. */
  you: number;
  error: RoomError | "unreachable" | null;
  setOpen: (open: boolean) => void;
  setName: (name: string) => void;
  setCode: (code: string) => void;
}

/** `online-room.ts` writes the state of the room. */
export const useOnlineStore = create<OnlineStore>()(
  persist(
    (set) => ({
      open: false,
      name: "",
      code: "",
      joining: false,
      connected: false,
      room: null,
      you: 0,
      error: null,
      setOpen: (open) => set({ open, error: null }),
      setName: (name) => set({ name }),
      setCode: (code) => set({ code }),
    }),
    {
      name: "monster-truck-derby-online",
      partialize: ({ name }) => ({ name }),
    }
  )
);
