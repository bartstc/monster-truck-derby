import GUI from "lil-gui";

export interface PowerSoundBenchActions {
  onLoop: () => void;
  /** The normal crash and the bolts. */
  onStrike: () => void;
  /** The loop for 2 s, then the strike. */
  onSequence: () => void;
  onEngine: (on: boolean) => void;
}

/**
 * The listening lab of the power sounds in the garage (dev only). Returns the function that removes the panel.
 */
// AIDEV-NOTE: Dev only. Add the next power here when it gets its sounds.
export const createPowerSoundBenchPanel = (
  actions: PowerSoundBenchActions
): (() => void) => {
  const gui = new GUI({ title: "Power sound bench: Thunder" });
  const choice = { ...actions, engine: false };
  gui.add(choice, "onLoop").name("▶ loaded punch (4 s)");
  gui.add(choice, "onStrike").name("▶ strike: crash + bolts");
  gui.add(choice, "onSequence").name("▶ full: punch 2 s → strike");
  gui.add(choice, "engine").name("idle engine bed").onChange(actions.onEngine);
  return () => gui.destroy();
};
