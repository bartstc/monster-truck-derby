import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { type RoomPlayer } from "@/types/room";

import { OnlineMenu } from "./OnlineMenu";
import { useOnlineStore } from "./stores/online-store";

const player = (id: number, ready: boolean): RoomPlayer => ({
  id,
  name: `Player ${id}`,
  truck: "frost",
  ready,
  pingMs: 20,
});

const show = (you: number, players: RoomPlayer[]) => {
  useOnlineStore.setState({
    you,
    connected: true,
    room: {
      code: "ABC234",
      hostId: 1,
      playing: false,
      players,
      setup: {
        arena: "junkyard",
        maxHp: 2000,
        difficulty: "normal",
        bots: true,
      },
    },
  });
  const handlers = {
    onCreate: vi.fn(),
    onJoin: vi.fn(),
    onLeave: vi.fn(),
    onReady: vi.fn(),
    onSetup: vi.fn(),
    onStart: vi.fn(),
  };
  render(<OnlineMenu {...handlers} />);
  return handlers;
};

const button = (name: string | RegExp) => screen.getByRole("button", { name });

describe("OnlineMenu", () => {
  beforeEach(() => useOnlineStore.setState({ room: null, error: null }));

  it("lets the host start only when the others are ready", () => {
    show(1, [player(1, false), player(2, false)]);

    expect(button("Start")).toBeDisabled();
  });

  it("lets the host turn the bots off", () => {
    const { onSetup } = show(1, [player(1, false), player(2, true)]);

    expect(button("Start")).toBeEnabled();
    fireEvent.click(button(/^Bots/));

    expect(onSetup).toHaveBeenCalledWith(
      expect.objectContaining({ bots: false })
    );
  });

  it("lets a guest be ready, but not change the setup", () => {
    const { onReady } = show(2, [player(1, false), player(2, false)]);

    expect(button(/^Arena/)).toBeDisabled();
    fireEvent.click(button("Ready"));

    expect(onReady).toHaveBeenCalledWith(true);
  });
});
