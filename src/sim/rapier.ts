import RAPIER from "@dimforge/rapier3d-compat";

let ready: Promise<void> | undefined;

// AIDEV-NOTE: One shared promise. Two parallel init() calls (StrictMode) could replace the WASM memory of a live world.
export const initRapier = (): Promise<void> => (ready ??= RAPIER.init());
