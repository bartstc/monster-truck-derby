import GUI from "lil-gui";

export interface PowerSoundBenchPanel {
  title: string;
  /** The time of the loop: the load, the charge or the active time of the power. */
  loopSeconds: number;
  /** False when the strike has no crash (Full Send). */
  crash: boolean;
  /** False when the strike plays only the normal crash (Cryo). */
  layer: boolean;
  /** True for a power with a second layer (Hidden Spikes, Plow, Wrecking Ball, Blades). */
  extra: boolean;
  /** True for a power with a sound at its end (Blades). */
  end: boolean;
  engineOn: boolean;
  onLoop: () => void;
  /** The crash (if any) and the strike layer. */
  onStrike: () => void;
  onExtra: () => void;
  onEnd: () => void;
  /** The loop for 2 s (or its full time, if shorter), then the strike. */
  onSequence: () => void;
  onEngine: (on: boolean) => void;
}

const strikeName = ({ crash, layer }: PowerSoundBenchPanel): string => {
  if (!crash) return "▶ strike: pulse";
  return layer ? "▶ strike: crash + layer" : "▶ strike: crash only";
};

/**
 * The listening lab of the power sounds in the garage (dev only). Returns the function that removes the panel.
 */
export const createPowerSoundBenchPanel = (
  panel: PowerSoundBenchPanel
): (() => void) => {
  const gui = new GUI({ title: panel.title });
  const choice = { ...panel, engine: panel.engineOn };
  const seconds = Math.min(2, panel.loopSeconds);
  gui.add(choice, "onLoop").name(`▶ loop (${panel.loopSeconds} s)`);
  gui.add(choice, "onStrike").name(strikeName(panel));
  if (panel.extra) gui.add(choice, "onExtra").name("▶ extra layer");
  if (panel.end) gui.add(choice, "onEnd").name("▶ end layer");
  gui.add(choice, "onSequence").name(`▶ full: loop ${seconds} s → strike`);
  gui.add(choice, "engine").name("idle engine bed").onChange(panel.onEngine);
  return () => gui.destroy();
};
