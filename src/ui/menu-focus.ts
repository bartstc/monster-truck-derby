export type Direction = "up" | "down" | "left" | "right";

type Box = Pick<DOMRect, "left" | "right" | "top" | "bottom">;

/** A control that is not in line with the focus is this much farther away. */
const OFFSET_WEIGHT = 3;

/** The space between two ranges, or 0 if they overlap. */
const gap = (minA: number, maxA: number, minB: number, maxB: number): number =>
  Math.max(0, minB - maxA, minA - maxB);

/** The index of the nearest box in the direction, or -1. */
export const nearestBox = (
  from: Readonly<Box>,
  boxes: readonly Readonly<Box>[],
  direction: Direction
): number => {
  const vertical = direction === "up" || direction === "down";
  const sign = direction === "down" || direction === "right" ? 1 : -1;
  let best = -1;
  let bestCost = Infinity;
  boxes.forEach((box, i) => {
    const forward = vertical
      ? (box.top + box.bottom - from.top - from.bottom) / 2
      : (box.left + box.right - from.left - from.right) / 2;
    if (forward * sign <= 1) return;
    const offset = vertical
      ? gap(from.left, from.right, box.left, box.right)
      : gap(from.top, from.bottom, box.top, box.bottom);
    const cost = Math.abs(forward) + offset * OFFSET_WEIGHT;
    if (cost >= bestCost) return;
    best = i;
    bestCost = cost;
  });
  return best;
};

/** The controls of the open dialog, or of the screen if there is no dialog. */
const menuControls = (): HTMLElement[] => {
  const root = document.querySelector('[role="dialog"]') ?? document;
  return [...root.querySelectorAll<HTMLElement>("button, input")];
};

const focusedControl = (controls: readonly HTMLElement[]): HTMLElement | null =>
  controls.find((control) => control === document.activeElement) ?? null;

const focusControl = (control: HTMLElement | undefined): void => {
  // `focusVisible` shows the outline also after a mouse click. The DOM types do not have it yet.
  const options: FocusOptions & { focusVisible: boolean } = {
    focusVisible: true,
  };
  control?.focus(options);
};

const focusedSlider = (): HTMLInputElement | null => {
  const { activeElement } = document;
  return activeElement instanceof HTMLInputElement &&
    activeElement.type === "range"
    ? activeElement
    : null;
};

export const isSliderFocused = (): boolean => focusedSlider() !== null;

/** Moves the focus, or changes the slider that has the focus. Without a focus, the first control gets it. */
export const moveMenuFocus = (direction: Direction): void => {
  const slider = focusedSlider();
  if (slider && (direction === "left" || direction === "right")) {
    if (direction === "right") slider.stepUp();
    else slider.stepDown();
    // React listens to the event, because a change from code sends none.
    slider.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }
  const controls = menuControls();
  const focused = focusedControl(controls);
  if (!focused) {
    focusControl(controls[0]);
    return;
  }
  const boxes = controls.map((control) => control.getBoundingClientRect());
  const next = nearestBox(focused.getBoundingClientRect(), boxes, direction);
  focusControl(controls[next]);
};

/** Clicks the control that has the focus. Without a focus, the first control gets it and no click occurs. */
export const selectMenuFocus = (): void => {
  const controls = menuControls();
  const focused = focusedControl(controls);
  if (focused) focused.click();
  else focusControl(controls[0]);
};
