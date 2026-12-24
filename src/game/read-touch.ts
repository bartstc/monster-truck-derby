import { addTouch } from "@/input/touch-input";
import { type InputCommand } from "@/sim/types";
import { useTouchStore } from "@/ui/stores/touch-store";

/** Adds the touch controls to `out`, and ends the presses of Flip and Power. */
export const readTouch = (out: InputCommand, steerDeadZone: number): void => {
  const touch = useTouchStore.getState();
  addTouch(out, touch, steerDeadZone);
  if (touch.flip || touch.power) {
    useTouchStore.setState({ flip: false, power: false });
  }
};
