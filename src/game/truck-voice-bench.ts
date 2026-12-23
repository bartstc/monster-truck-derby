import { createTruckVoiceBenchPanel } from "@/debug/truck-voice-bench-panel";
import { useGarageStore } from "@/ui/stores/garage-store";
import { useSoundStore } from "@/ui/stores/sound-store";

import { getMixer } from "./session-mixer";

interface EngineVoice {
  name: string;
  layout: string;
  rpm: [idle: number, top: number];
  p: Record<string, number>;
}

interface NitroVoice {
  name: string;
  pitch: number;
  drive: number;
  /** The level of each layer, in dB. */
  levels: Record<string, number>;
}

interface LabTruck {
  id: string;
  name: string;
  key: string;
  /** How fast the rpm changes. */
  speed: number;
  engines: EngineVoice[];
  nitros: NitroVoice[];
}

type LayerBuffers = Record<string, AudioBuffer>;

/** The exports of `specs/truck-voices-lab/` that the bench uses. */
interface Lab {
  TRUCKS: LabTruck[];
  TODAY: { engine: EngineVoice; nitro: NitroVoice };
  /** The names of the versions that the dev selected, for each truck. */
  PICKS: Record<string, [engine: string, nitro: string]>;
  BASE: Record<string, number>;
  EXTRA: Record<string, number>;
  EngineCore: new (
    sampleRate: number,
    seed: number
  ) => {
    rpm: number;
    targetRpm: number;
    load: number;
    targetLoad: number;
    set: (voice: EngineVoice) => void;
    process: (left: Float32Array, right: Float32Array) => void;
  };
  OFF: number;
  SR: number;
  SOUNDS: { nitro: { layers: Record<string, { make: unknown }> } };
  db: (decibels: number) => number;
  renderLayer: (sound: "nitro", layer: string) => Float32Array<ArrayBuffer>[];
  loudness: (buffer: AudioBuffer) => Promise<number>;
  matchTrim: (
    sound: "nitro",
    voice: NitroVoice,
    buffers: LayerBuffers
  ) => Promise<number>;
  startSound: (
    context: AudioContext,
    destination: AudioNode,
    sound: "nitro",
    voice: NitroVoice,
    buffers: LayerBuffers,
    options: { trim: number; force: number }
  ) => { stop: () => void };
}

// AIDEV-NOTE: The bench runs the files of the lab and not a copy, so both have the same sound. The glob gives an empty
// map if the lab folder does not exist, and then the garage has no bench.
const FILES = import.meta.glob<Partial<Lab>>(
  "/specs/truck-voices-lab/{trucks,engine-core,nitro-dsp}.js",
  { eager: true }
);
const LAB = Object.values(FILES).reduce<Partial<Lab>>(
  (all, file) => ({ ...all, ...file }),
  {}
);
const isLab = (lab: Partial<Lab>): lab is Lab =>
  Boolean(lab.TRUCKS && lab.EngineCore && lab.startSound);

/** Only the dev server has this path. */
const WORKLET_URL = "/specs/truck-voices-lab/engine-worklet.js";
// AIDEV-NOTE: Increase the number when the versions or PICKS change, because the old choices hide the new defaults.
const STORAGE_KEY = "monster-truck-derby-voice-bench-2";
/** The loudness target of the engines in the lab. In LUFS. */
const ENGINE_LUFS = -17;
/** The rise of the rpm share in each of the three gears of the lab, per second. */
const GEAR_RATES = [0.8, 0.5, 0.32];
const KEYS: Readonly<Record<string, "gas" | "nitro">> = {
  KeyW: "gas",
  KeyN: "nitro",
  ShiftLeft: "nitro",
  ShiftRight: "nitro",
};

interface BenchState {
  choices: Record<string, { engine: number; nitro: number }>;
  engines: Record<string, EngineVoice>;
  nitros: Record<string, NitroVoice>;
  volume: { engineDb: number; nitroDb: number };
}

const loadState = (): BenchState => ({
  choices: {},
  engines: {},
  nitros: {},
  volume: { engineDb: -4, nitroDb: 0 },
  // Only `save` writes this value.
  ...(JSON.parse(
    localStorage.getItem(STORAGE_KEY) ?? "{}"
  ) as Partial<BenchState>),
});

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => window.setTimeout(resolve, ms));

// These live as long as the page, because a new arena makes a new garage and the renders are slow.
const layerBuffers: LayerBuffers = {};
const trims = new Map<string, number>();
let engineNode: Promise<AudioWorkletNode> | null = null;

// AIDEV-NOTE: The worklet of the lab never stops, so the page makes only one node, at the first use.
const getEngineNode = (context: AudioContext): Promise<AudioWorkletNode> => {
  engineNode ??= context.audioWorklet.addModule(WORKLET_URL).then(
    () =>
      new AudioWorkletNode(context, "fleet-engine", {
        numberOfInputs: 0,
        outputChannelCount: [2],
      })
  );
  return engineNode;
};

/** The listening lab of the truck voices in the garage (dev only): `specs/truck-voices-brief.md`. */
export class TruckVoiceBench {
  private readonly context = getMixer().context;
  private readonly bus = getMixer().createSfxBus();
  private readonly engineGain = new GainNode(this.context, { gain: 0 });
  private readonly engineVolume = new GainNode(this.context);
  private readonly nitroVolume = new GainNode(this.context);
  private readonly state = loadState();
  private type = "";
  private truck: LabTruck | null = null;
  private disposePanel: (() => void) | null = null;
  private musicMuted = false;
  /** The worklet while the engine is on. */
  private node: AudioWorkletNode | null = null;
  private engineOn = false;
  private gas = false;
  private nitro: { stop: () => void } | null = null;
  /** A stop or a new start changes these numbers, so an older start that still waits ends. */
  private engineRun = 0;
  private nitroRun = 0;
  private demoRun = 0;
  /** The rpm in the range of the truck, 0..1. */
  private share = 0;
  private gear = 0;
  /** The time that remains in a gear change, in s. */
  private shiftSeconds = 0;
  private lastMs = 0;
  /** The test of the garage uses the same keys, so the bench is silent during it. */
  private readonly unsubscribeTest = useGarageStore.subscribe(
    ({ testing }) => testing && this.stop()
  );

  constructor() {
    const limiter = new DynamicsCompressorNode(this.context, {
      threshold: -2,
      knee: 0,
      ratio: 20,
      attack: 0.001,
      release: 0.1,
    });
    this.engineGain.connect(this.engineVolume).connect(limiter);
    this.nitroVolume.connect(limiter).connect(this.bus.input);
    // The capture phase, because lil-gui stops the key events when its panel has the focus.
    window.addEventListener("keydown", this.onKey, true);
    window.addEventListener("keyup", this.onKey, true);
    window.addEventListener("blur", this.release);
  }

  /** Call it one time for each frame of the garage, with the selected truck type. */
  update(type: string): void {
    if (type !== this.type) this.select(type);
    const nowMs = performance.now();
    const seconds = Math.min(0.05, (nowMs - this.lastMs) / 1000);
    this.lastMs = nowMs;
    if (this.engineOn) this.drive(seconds);
  }

  dispose(): void {
    this.unsubscribeTest();
    this.stop();
    this.disposePanel?.();
    this.muteMusic(false);
    engineNode?.then((node) => node.disconnect()).catch(console.error);
    this.bus.dispose();
    window.removeEventListener("keydown", this.onKey, true);
    window.removeEventListener("keyup", this.onKey, true);
    window.removeEventListener("blur", this.release);
  }

  private select(type: string): void {
    this.stop();
    this.type = type;
    // The lab has the name of the truck, and the game has the name of the file.
    const id = type === "v8-truck" ? "bully" : type;
    this.truck = LAB.TRUCKS?.find((truck) => truck.id === id) ?? null;
    this.showPanel();
  }

  private showPanel(): void {
    this.disposePanel?.();
    this.disposePanel = null;
    const { truck, state } = this;
    if (!truck || !isLab(LAB)) return;
    const { TODAY, OFF } = LAB;
    const names = (voices: { name: string }[], today: string): string[] => [
      ...voices.map(({ name }, i) => `${"ABCDEF"[i]}: ${name}`),
      today,
    ];
    const choice = this.choiceOf(truck);
    this.disposePanel = createTruckVoiceBenchPanel({
      title: `Truck voice: ${truck.name}`,
      engines: names(truck.engines, TODAY.engine.name),
      nitros: names(truck.nitros, TODAY.nitro.name),
      choice,
      volume: state.volume,
      engine: this.engineOf(LAB, truck),
      nitro: this.nitroOf(LAB, truck),
      musicMuted: this.musicMuted,
      offDb: OFF,
      onVersion: () => {
        this.save();
        this.showPanel();
        this.play(this.demo());
      },
      onVolume: () => {
        this.applyVolume();
        this.save();
      },
      onEngineDrag: () => {
        const { layout, rpm, p } = this.engineOf(LAB, truck);
        this.node?.port.postMessage({ def: { layout, rpm, p } });
      },
      onEngineEdit: () => {
        this.save();
        if (this.engineOn) this.play(this.startEngine());
      },
      onNitroEdit: () => {
        this.save();
        this.play(this.nitroOnly());
      },
      onDemo: () => this.play(this.demo()),
      onIdle: () => this.play(this.startEngine()),
      onNitro: () => this.play(this.nitroOnly()),
      onStop: () => this.stop(),
      onReset: () => {
        this.stop();
        delete state.engines[`${truck.id}/${choice.engine}`];
        delete state.nitros[`${truck.id}/${choice.nitro}`];
        this.save();
        this.showPanel();
      },
      onCopy: () => this.play(this.copy()),
      onMusicMuted: (muted) => this.muteMusic(muted),
    });
    this.applyVolume();
  }

  /** The first choice is the selection of the dev. The index after the last version is the sound of today. */
  private choiceOf(truck: LabTruck): { engine: number; nitro: number } {
    const [engine, nitro] = LAB.PICKS?.[truck.id] ?? [];
    const indexOf = (voices: { name: string }[], pick?: string): number => {
      const index = voices.findIndex(({ name }) => name === pick);
      return index < 0 ? voices.length : index;
    };
    return (this.state.choices[truck.id] ??= {
      engine: indexOf(truck.engines, engine),
      nitro: indexOf(truck.nitros, nitro),
    });
  }

  /** The selected engine with the changes of the sliders. It has a value for each parameter. */
  private engineOf(lab: Lab, truck: LabTruck): EngineVoice {
    const { engine } = this.choiceOf(truck);
    const base = truck.engines[engine] ?? lab.TODAY.engine;
    return (this.state.engines[`${truck.id}/${engine}`] ??= {
      ...structuredClone(base),
      p: { ...lab.BASE, ...lab.EXTRA, ...base.p },
    });
  }

  /** The selected nitro with the changes of the sliders. It has a level for each layer. */
  private nitroOf(lab: Lab, truck: LabTruck): NitroVoice {
    const { nitro } = this.choiceOf(truck);
    const base = truck.nitros[nitro] ?? lab.TODAY.nitro;
    const off = Object.entries(lab.SOUNDS.nitro.layers)
      .filter(([, { make }]) => make)
      .map(([name]) => [name, lab.OFF] as const);
    return (this.state.nitros[`${truck.id}/${nitro}`] ??= {
      ...base,
      levels: { ...Object.fromEntries(off), ...base.levels },
    });
  }

  private save(): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
  }

  private applyVolume(): void {
    if (!isLab(LAB)) return;
    const { engineDb, nitroDb } = this.state.volume;
    this.engineVolume.gain.value = LAB.db(engineDb);
    this.nitroVolume.gain.value = LAB.db(nitroDb);
  }

  /** It does not change the sound settings of the player. */
  private muteMusic(muted: boolean): void {
    this.musicMuted = muted;
    const levels = useSoundStore.getState();
    getMixer().setLevels(muted ? { ...levels, musicVolume: 0 } : levels);
  }

  private play(sound: Promise<void>): void {
    sound.catch(console.error);
  }

  private async startEngine(): Promise<void> {
    const { truck, context } = this;
    if (!truck || !isLab(LAB)) return;
    const run = ++this.engineRun;
    if (!this.engineOn) {
      this.share = 0;
      this.gear = 0;
      this.shiftSeconds = 0;
    }
    this.engineOn = true;
    const voice = this.engineOf(LAB, truck);
    const node = await getEngineNode(context);
    const trim = await this.engineTrim(LAB, voice);
    if (run !== this.engineRun) return;
    if (this.node !== node) {
      // A new firing pattern starts at once, so it starts in silence.
      this.engineGain.gain.setTargetAtTime(0, context.currentTime, 0.008);
      await wait(35);
      if (run !== this.engineRun) return;
      node.connect(this.engineGain);
      this.node = node;
    }
    const { layout, rpm, p } = voice;
    node.port.postMessage({ def: { layout, rpm, p } });
    this.engineGain.gain.setTargetAtTime(trim, context.currentTime, 0.03);
  }

  private stopEngine(): void {
    this.engineRun++;
    this.engineOn = false;
    this.gas = false;
    this.node = null;
    this.engineGain.gain.setTargetAtTime(0, this.context.currentTime, 0.1);
  }

  private async startNitro(): Promise<void> {
    const { truck } = this;
    if (!truck || !isLab(LAB)) return;
    const run = ++this.nitroRun;
    const voice = this.nitroOf(LAB, truck);
    const buffers = this.nitroBuffers(LAB, voice);
    const trim = await this.nitroTrim(LAB, voice, buffers);
    if (run !== this.nitroRun) return;
    this.nitro?.stop();
    this.nitro = LAB.startSound(
      this.context,
      this.nitroVolume,
      "nitro",
      voice,
      buffers,
      { trim, force: 1 }
    );
  }

  private stopNitro(): void {
    this.nitroRun++;
    this.nitro?.stop();
    this.nitro = null;
  }

  private stop(): void {
    this.demoRun++;
    this.stopNitro();
    this.stopEngine();
  }

  private async nitroOnly(): Promise<void> {
    this.stop();
    const run = this.demoRun;
    await this.startNitro();
    await wait(1900);
    if (run === this.demoRun) this.stopNitro();
  }

  private async demo(): Promise<void> {
    this.stop();
    const run = this.demoRun;
    const steps: [action: () => unknown, ms: number][] = [
      [() => this.startEngine(), 900],
      [() => (this.gas = true), 2000],
      [() => this.startNitro(), 1700],
      [() => this.release(), 1300],
      [() => this.stop(), 0],
    ];
    for (const [action, ms] of steps) {
      if (run !== this.demoRun) return;
      await action();
      await wait(ms);
    }
  }

  /** The gears of the lab: the rpm share rises with the gas, and each gear change cuts the load for a moment. */
  private drive(seconds: number): void {
    const { truck, node } = this;
    if (!truck || !isLab(LAB)) return;
    const { rpm, p } = this.engineOf(LAB, truck);
    const last = GEAR_RATES.length - 1;
    let load = 0;
    if (this.shiftSeconds > 0) {
      this.shiftSeconds -= seconds;
      this.share -= seconds * 3;
    } else if (this.gas || this.nitro) {
      load = 1;
      const boost = this.nitro ? 1.5 : 1;
      this.share += GEAR_RATES[this.gear] * truck.speed * boost * seconds;
      if (this.share > 0.97 && this.gear < last) {
        this.gear++;
        this.shiftSeconds = 0.13;
      } else if (this.share > 1.02) this.share = 0.98;
    } else {
      this.share -= 0.55 * Math.sqrt(truck.speed) * seconds;
      if (this.share < 0.35) this.gear = 0;
    }
    const shake = Math.sin(performance.now() / 170) * 0.006 * p.lope;
    this.share = Math.max(shake, this.share);
    node?.port.postMessage({
      rpm: rpm[0] + (rpm[1] - rpm[0]) * this.share,
      load,
    });
  }

  /** The gain that puts the engine at the loudness target, at 70% of the rpm range with full gas. */
  private async engineTrim(lab: Lab, voice: EngineVoice): Promise<number> {
    const { layout, rpm, p } = voice;
    const key = JSON.stringify([layout, rpm, p]);
    const known = trims.get(key);
    if (known !== undefined) return known;
    const { EngineCore, SR } = lab;
    const core = new EngineCore(SR, 3);
    core.set(voice);
    core.rpm = core.targetRpm = rpm[0] + (rpm[1] - rpm[0]) * 0.7;
    core.load = core.targetLoad = 1;
    core.process(new Float32Array(SR), new Float32Array(SR));
    const buffer = new AudioBuffer({
      numberOfChannels: 2,
      length: Math.floor(SR * 0.8),
      sampleRate: SR,
    });
    core.process(buffer.getChannelData(0), buffer.getChannelData(1));
    const trim = lab.db(ENGINE_LUFS - (await lab.loudness(buffer)));
    trims.set(key, trim);
    return trim;
  }

  private nitroBuffers(lab: Lab, { levels }: NitroVoice): LayerBuffers {
    const active = Object.keys(levels).filter((name) => levels[name] > lab.OFF);
    for (const name of active) {
      if (name in layerBuffers) continue;
      const [left, right] = lab.renderLayer("nitro", name);
      const buffer = new AudioBuffer({
        numberOfChannels: 2,
        length: left.length,
        sampleRate: lab.SR,
      });
      buffer.copyToChannel(left, 0);
      buffer.copyToChannel(right, 1);
      layerBuffers[name] = buffer;
    }
    return Object.fromEntries(active.map((name) => [name, layerBuffers[name]]));
  }

  private async nitroTrim(
    lab: Lab,
    voice: NitroVoice,
    buffers: LayerBuffers
  ): Promise<number> {
    const { pitch, drive, levels } = voice;
    const key = JSON.stringify([pitch, drive, levels]);
    const trim =
      trims.get(key) ?? (await lab.matchTrim("nitro", voice, buffers));
    trims.set(key, trim);
    return trim;
  }

  /** The same format as the copied result of the lab, without the verdicts. */
  private async copy(): Promise<void> {
    if (!isLab(LAB)) return;
    const trucks: Record<string, unknown> = {};
    for (const truck of LAB.TRUCKS) {
      const engine = this.engineOf(LAB, truck);
      const nitro = this.nitroOf(LAB, truck);
      const buffers = this.nitroBuffers(LAB, nitro);
      const { layout, rpm, p } = engine;
      const { pitch, drive, levels } = nitro;
      const on = Object.keys(buffers).map((name) => [name, levels[name]]);
      trucks[truck.id] = {
        engine: {
          version: engine.name,
          layout,
          rpm,
          p,
          trim: await this.engineTrim(LAB, engine),
        },
        nitro: {
          version: nitro.name,
          pitch,
          drive,
          levels: Object.fromEntries(on) as Record<string, number>,
          trim: await this.nitroTrim(LAB, nitro, buffers),
        },
      };
    }
    const { engineDb, nitroDb } = this.state.volume;
    const result = {
      engineVolumeDb: engineDb,
      nitroVolumeDb: nitroDb,
      trucks,
    };
    await navigator.clipboard.writeText(JSON.stringify(result, null, 1));
  }

  private readonly release = (): void => {
    this.gas = false;
    this.stopNitro();
  };

  private readonly onKey = (event: KeyboardEvent): void => {
    const key = KEYS[event.code];
    if (!key || !this.truck || useGarageStore.getState().testing) return;
    if (event.type === "keyup") {
      if (key === "gas") this.gas = false;
      else this.stopNitro();
      return;
    }
    const typing =
      event.target instanceof HTMLInputElement && event.target.type === "text";
    if (typing || event.repeat || event.ctrlKey || event.metaKey) return;
    // A key takes the control from a demo.
    this.demoRun++;
    if (!this.engineOn) this.play(this.startEngine());
    if (key === "gas") this.gas = true;
    else this.play(this.startNitro());
  };
}
