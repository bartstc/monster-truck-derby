// Renders the nitro layers of `src/data/truck-voices.json` that have no file yet, from `specs/truck-voices-lab/`.
// Run: node scripts/render-nitro-layers.mjs (needs ffmpeg)
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

import { renderLayer, SR } from "../specs/truck-voices-lab/nitro-dsp.js";

const root = new URL("..", import.meta.url).pathname;
const { nitroLayers } = JSON.parse(
  readFileSync(`${root}src/data/truck-voices.json`, "utf8")
);

for (const name of Object.keys(nitroLayers)) {
  const file = `${root}public/assets/audio/truck-lab/nitro-${name}-0.ogg`;
  if (existsSync(file)) continue;
  const [left, right] = renderLayer("nitro", name);
  const samples = new Float32Array(left.length * 2);
  left.forEach((value, i) => {
    samples[i * 2] = value;
    samples[i * 2 + 1] = right[i];
  });
  const input = `-f f32le -ar ${SR} -ac 2 -i pipe:0`.split(" ");
  const output = "-c:a libvorbis -q:a 5 -map_metadata -1".split(" ");
  const { status, stderr } = spawnSync(
    "ffmpeg",
    ["-v", "error", ...input, ...output, file],
    { input: Buffer.from(samples.buffer) }
  );
  if (status !== 0) throw new Error(`${name}: ${stderr}`);
  console.log(name);
}
