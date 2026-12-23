import {
  ENGINE_PROCESSOR,
  EngineCore,
  type EngineMessage,
} from "./engine-core";

// AIDEV-NOTE: The DOM types do not have the AudioWorklet scope. These are the parts that this file uses.
declare const sampleRate: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(
  name: string,
  processor: new () => AudioWorkletProcessor
): void;

/** Runs the synthetic engine in the audio thread. */
class EngineProcessor extends AudioWorkletProcessor {
  private core: EngineCore | null = null;
  private stopped = false;

  constructor() {
    super();
    this.port.onmessage = ({ data }: MessageEvent<EngineMessage>) => {
      if (data.stop) this.stopped = true;
      if (data.voice) this.core = new EngineCore(sampleRate, data.voice, 7);
      if (!this.core) return;
      if (data.rpm !== undefined) this.core.targetRpm = data.rpm;
      if (data.load !== undefined) this.core.targetLoad = data.load;
    };
  }

  process(_inputs: Float32Array[][], [output]: Float32Array[][]): boolean {
    this.core?.process(output[0], output[1] ?? output[0]);
    return !this.stopped;
  }
}

registerProcessor(ENGINE_PROCESSOR, EngineProcessor);
