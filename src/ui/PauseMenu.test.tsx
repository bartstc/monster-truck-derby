import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { PauseMenu } from "./PauseMenu";

describe("PauseMenu", () => {
  it.each(["Resume", "Restart", "Quit to garage"])(
    "reports only the click on %s",
    (name) => {
      const actions = {
        Resume: vi.fn(),
        Restart: vi.fn(),
        "Quit to garage": vi.fn(),
      };
      render(
        <PauseMenu
          onResume={actions.Resume}
          onRestart={actions.Restart}
          onQuit={actions["Quit to garage"]}
        />
      );

      fireEvent.click(screen.getByRole("button", { name }));

      for (const [action, spy] of Object.entries(actions)) {
        expect(spy).toHaveBeenCalledTimes(action === name ? 1 : 0);
      }
    }
  );
});
