---
schema_version: 1
id: 005-one-truck
artifact: design
status: approved
author: bartstc
created: 2026-12-20
last_updated: 2026-12-20
---

# One Truck — Design

## 1. Building Blocks Diff

### Added

- `driveTruck` (sim-system) — engine, brake, steer, handbrake; see [contracts/drive-truck.md](./contracts/drive-truck.md)
- `applyAssists` (sim-system) — boost, air control, downforce, self-right; in the same contract
- `src/sim/vehicle/truck.ts` — creates the body, the colliders and the vehicle controller from the truck data
- `src/sim/arena.ts` — creates the static colliders from the arena data
- `src/sim/math/det.ts` — only the functions that the sim needs, with tests
- `src/data/trucks/default.json`, `src/data/arenas/junkyard.json` (data-file) — truck and arena
- `src/data/camera.json`, `src/data/render.json`, `src/data/engine-sound.json`, `src/data/key-bindings.json` (data-file)
- `src/input/keyboard.ts` — keys to `InputCommand`, with throttle and steer quantized to int8 steps
- `src/render/truck-view.ts`, `src/render/arena-view.ts` — placeholder shapes in palette colors
- `src/render/follow-camera.ts` — follows the truck; milestone 2 adds the snap and returns the snap error
- `src/render/truck-view.ts` in milestone 2 — moves the wheels, the axles and the shock absorbers; the detailed shape replaces the boxes (R22, R24)
- `src/render/truck-geometry.ts` — one function for each part, then one merged geometry with vertex colors (R22)
- `src/render/paint-map.ts` — text maps to a `NearestFilter` texture, with unit tests (R23)
- `src/data/truck-paint/default.json` (data-file) — the paint maps
- `chrome` ramp in `src/data/palettes/neon-night.json`
- `upscalePass` (render-pass) — sub-pixel offset, crop of the 2 px border, integer upscale, color space
- `src/render/tire-tracks.ts` — ring buffer of instanced quads
- `src/audio/engine-sound.ts` — synthesizer from [audio.md](../../docs/game/audio.md); the buses come later
- `src/debug/tuning-panel.ts`, `src/debug/physics-lines.ts`, `src/debug/frame-stats.ts`
- `src/game/match-params.ts` — reads the URL
- `src/test-lib/run-sim.ts`, `src/test-lib/determinism.ts` — helpers for sim tests and the scripted match

### Modified

- `src/sim/sim.ts` — Rapier world, truck list, order of the systems, async creation, `dispose()`
- `src/sim/types.ts` — `flip` in `InputCommand` (approved, D009); trucks, boost, timers and `rng` in `SimState`
- `src/game/game.ts` — async start, input, debug tools, audio
- `src/render/renderer.ts` — scene, interpolation, pipeline; the canvas gets the size of the upscaled picture
- `src/app/GameCanvas.tsx` — handles a failed start

### Deleted

- None

## 2. Design Decisions

- **State and not events.** Render and audio read wheels, contacts, speed and boost from `SimState`. Phase 1 adds no `SimEvent`. Rejected: a callback or an event for each contact, because a contact is a state.
- **Tuning is a parameter of each truck.** The panel changes a copy of the truck data that `Game` gives to the sim. Respawn creates a new `Sim`. Rejected: a method that changes the sim from outside, because `step` is the only entry point.
- **The snap is separate from the pass.** `RenderPixelatedPass` stays unmodified at 484×274 with pixel size 1. `upscalePass` does the offset and the crop, so Phase 2 can replace the first pass only. Rejected: a CSS offset of the canvas, because it makes device pixels uneven.
- **The truck look is our own code and data (D018).** Parts come from geometry, and flat surface detail comes from paint maps. Rejected: a downloaded model, because a low-poly kit probably does not have this look (not checked). Rejected: single-pixel details, because they flicker when the truck turns.
- **Characters.** Trucks and arena have separate collision groups for colliders and wheel rays. The rules are in [characters.md](../../docs/game/characters.md). Rejected: an ability interface now (D012).

## 3. Boundaries

### ✅ Always (proceed without asking)

- Create the files in section 1, with unit and sim tests next to the source
- Select a start value that no document gives, add it to `src/data/` and to the panel, and report it
- Update `docs/` for each changed system, and add the rows for D010 and D014 to `docs/shortcuts.md`

### ⚠️ Ask First (needs human approval)

- Change `InputCommand` in `src/sim/types.ts` beyond `flip`, or change `SimEvent`
- Store the first golden hash, or change it after that
- Add a dependency to `package.json`, or change `eslint.layers.mjs`
- Change the art resolution (D019)
- Start the next milestone before the dev played the build

### 🚫 Never (hard stops)

- Change the version of `@dimforge/rapier3d-compat`
- Import `src/debug/` in the production bundle, or call `sim.step` from outside `src/game/` and tests
- Build damage, bots, HUD, the jump or an ability system
