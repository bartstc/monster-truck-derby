import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Results } from "./Results";
import { useResultsStore } from "./stores/results-store";

describe("Results", () => {
  it("shows the winner and starts a rematch", () => {
    useResultsStore.setState({
      winner: "Bot 3",
      playerWon: false,
      rows: [
        {
          id: 3,
          name: "Bot 3",
          place: 1,
          kos: 2,
          crushes: 1,
          damage: 812.4,
          poison: 0,
          healBlocked: 0,
        },
      ],
    });
    const onRematch = vi.fn();
    render(<Results onRematch={onRematch} onMenu={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Rematch" }));

    expect(screen.getByRole("heading")).toHaveTextContent("Bot 3 wins");
    expect(screen.getByRole("cell", { name: "812" })).toBeInTheDocument();
    expect(onRematch).toHaveBeenCalledOnce();
  });
});
