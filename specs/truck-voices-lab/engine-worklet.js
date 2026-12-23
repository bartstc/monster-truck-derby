import { EngineCore } from "./engine-core.js";
registerProcessor(
  "fleet-engine",
  class extends AudioWorkletProcessor {
    constructor() {
      super();
      this.core = new EngineCore(sampleRate, 7);
      this.port.onmessage = ({ data }) => {
        if (data.def) this.core.set(data.def);
        if (data.rpm) this.core.targetRpm = data.rpm;
        if (data.load !== undefined) this.core.targetLoad = data.load;
      };
    }
    process(_, [out]) {
      this.core.process(out[0], out[1] ?? out[0]);
      return true;
    }
  }
);
