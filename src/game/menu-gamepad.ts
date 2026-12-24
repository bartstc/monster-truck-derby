import gamepadData from "@/data/gamepad.json";
import { findGamepad, isPressed } from "@/input/gamepad-input";
import {
  type Direction,
  isSliderFocused,
  moveMenuFocus,
  selectMenuFocus,
} from "@/ui/menu-focus";
import { useGarageStore } from "@/ui/stores/garage-store";
import { usePauseStore } from "@/ui/stores/pause-store";
import { useScreenStore } from "@/ui/stores/screen-store";

import { getMixer } from "./session-mixer";

const { menu, buttons } = gamepadData;
const DIRECTIONS: readonly Direction[] = ["up", "down", "left", "right"];
const BUTTONS = [
  ...DIRECTIONS.map((direction) => menu[direction]),
  menu.select,
  menu.back,
  buttons.pause,
];

/** The gamepad in the menus, and the pause button. It lives as long as the page. */
export class MenuGamepad {
  private frameId = requestAnimationFrame((nowMs) => this.frame(nowMs));
  /** The buttons that were down in the last frame, with the same index as `BUTTONS`. */
  private readonly down = BUTTONS.map(() => true);
  private repeatAtMs = Infinity;

  dispose(): void {
    cancelAnimationFrame(this.frameId);
  }

  private readonly frame = (nowMs: number): void => {
    this.frameId = requestAnimationFrame(this.frame);
    const pad = findGamepad();
    if (!pad) return;
    for (let i = 0; i < BUTTONS.length; i++) {
      const down = isPressed(pad, BUTTONS[i]);
      const wasDown = this.down[i];
      this.down[i] = down;
      if (down && !wasDown) {
        this.repeatAtMs = nowMs + menu.sliderRepeatDelaySeconds * 1000;
        this.press(BUTTONS[i]);
      } else if (down && nowMs >= this.repeatAtMs) this.repeat(i, nowMs);
    }
  };

  private press(button: number): void {
    // AIDEV-NOTE: Some browsers permit sound only after a key or a click. Then this does nothing.
    const { context } = getMixer();
    if (context.state !== "running") context.resume().catch(console.error);

    const { screen, goTo } = useScreenStore.getState();
    const { paused, setPaused } = usePauseStore.getState();
    const { testing, setTesting, setPage } = useGarageStore.getState();
    if (button === buttons.pause) {
      if (screen === "match") setPaused(!paused);
      else if (screen === "menu" && testing) setTesting(false);
      return;
    }
    // The buttons drive the truck, in the match and in the test of the garage.
    if ((screen === "match" && !paused) || (screen === "menu" && testing)) {
      return;
    }
    if (button === menu.select) selectMenuFocus();
    else if (button === menu.back) {
      if (screen === "match") setPaused(false);
      else if (screen === "results") goTo("menu");
      else setPage(null);
    } else {
      const direction = DIRECTIONS.find((d) => menu[d] === button);
      if (direction) moveMenuFocus(direction);
    }
  }

  /** Only a slider repeats, because the focus moves one control for each press. */
  private repeat(index: number, nowMs: number): void {
    const direction = DIRECTIONS[index];
    if (direction !== "left" && direction !== "right") return;
    if (!isSliderFocused()) return;
    this.repeatAtMs = nowMs + menu.sliderRepeatSeconds * 1000;
    this.press(BUTTONS[index]);
  }
}
