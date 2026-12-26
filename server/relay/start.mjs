import process from "node:process";
import { fileURLToPath } from "node:url";

import { runnerImport } from "vite";

// Vite reads the TypeScript, the same as in the game, so the relay needs no build.
const { module } = await runnerImport(
  fileURLToPath(new URL("./node.ts", import.meta.url)),
  { configFile: false }
);
const { port } = await module.startNodeRelay(Number(process.env.PORT ?? 8787));
console.error(`The relay runs on http://localhost:${port}`);
