import GUI from "lil-gui";

export interface TruckVoiceBenchPanel {
  title: string;
  /** The names of the versions. The index is the value of the choice. */
  engines: readonly string[];
  nitros: readonly string[];
  /** The panel changes these objects in place. */
  choice: { engine: number; nitro: number };
  volume: { engineDb: number; nitroDb: number };
  engine: { rpm: [idle: number, top: number]; p: Record<string, number> };
  nitro: { pitch: number; drive: number; levels: Record<string, number> };
  musicMuted: boolean;
  /** This level of a nitro layer, in dB, is off. */
  offDb: number;
  onVersion: () => void;
  onVolume: () => void;
  /** Runs during the drag of an engine slider. */
  onEngineDrag: () => void;
  onEngineEdit: () => void;
  onNitroEdit: () => void;
  onDemo: () => void;
  onIdle: () => void;
  onNitro: () => void;
  onStop: () => void;
  onReset: () => void;
  onCopy: () => void;
  onMusicMuted: (muted: boolean) => void;
}

const versions = (names: readonly string[]): Record<string, number> =>
  Object.fromEntries(names.map((name, i) => [name, i]));

/** The listening lab of the truck voices in the garage (dev only). Returns the function that removes the panel. */
export const createTruckVoiceBenchPanel = (
  panel: TruckVoiceBenchPanel
): (() => void) => {
  const gui = new GUI({ title: panel.title, width: 300 });
  // The panel of the power sounds has the right side.
  gui.domElement.style.right = "auto";
  gui.domElement.style.left = "15px";
  const { choice, volume, engine, nitro } = panel;
  gui.add(choice, "engine", versions(panel.engines)).onChange(panel.onVersion);
  gui.add(choice, "nitro", versions(panel.nitros)).onChange(panel.onVersion);
  gui.add(panel, "onDemo").name("▶ demo: idle → gas → nitro → lift");
  gui.add(panel, "onIdle").name("▶ engine on (hold W: gas, N/Shift: nitro)");
  gui.add(panel, "onNitro").name("▶ nitro only");
  gui.add(panel, "onStop").name("■ stop");
  gui
    .add(panel, "musicMuted")
    .name("mute the menu music")
    .onChange(panel.onMusicMuted);
  gui.add(volume, "engineDb", -24, 6, 1).onChange(panel.onVolume);
  gui.add(volume, "nitroDb", -18, 12, 1).onChange(panel.onVolume);

  const engineFolder = gui.addFolder("Engine sliders").close();
  for (const name of Object.keys(engine.p)) {
    engineFolder.add(engine.p, name, 0, 1, 0.05);
  }
  engineFolder.add(engine.rpm, "0", 400, 2000, 50).name("idle rpm");
  engineFolder.add(engine.rpm, "1", 2000, 10000, 100).name("top rpm");
  engineFolder.onChange(panel.onEngineDrag);
  engineFolder.onFinishChange(panel.onEngineEdit);

  const nitroFolder = gui
    .addFolder(`Nitro sliders (${panel.offDb} dB = off)`)
    .close();
  nitroFolder.add(nitro, "pitch", -10, 6, 1);
  nitroFolder.add(nitro, "drive", 0, 24, 1);
  for (const name of Object.keys(nitro.levels)) {
    nitroFolder.add(nitro.levels, name, panel.offDb, 6, 1);
  }
  nitroFolder.onFinishChange(panel.onNitroEdit);

  gui.add(panel, "onReset").name("reset the sliders of this truck");
  gui.add(panel, "onCopy").name("copy the result of all trucks");
  return () => gui.destroy();
};
