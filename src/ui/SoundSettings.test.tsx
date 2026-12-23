import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SoundSettings } from "./SoundSettings";
import { useSoundStore } from "./stores/sound-store";

describe("SoundSettings", () => {
  it("changes the volume of the music", () => {
    render(<SoundSettings />);

    fireEvent.change(screen.getByRole("slider", { name: "Music" }), {
      target: { value: "0.25" },
    });

    expect(useSoundStore.getState().musicVolume).toBe(0.25);
  });

  it("changes the volume of the effects", () => {
    render(<SoundSettings />);

    fireEvent.change(screen.getByRole("slider", { name: "Effects" }), {
      target: { value: "0.5" },
    });

    expect(useSoundStore.getState().sfxVolume).toBe(0.5);
  });
});
