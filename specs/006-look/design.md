---
schema_version: 1
id: 006-look
artifact: design
status: approved
author: bartstc
created: 2026-12-20
last_updated: 2026-12-20
---

# Look — Design

Order in a frame: reflection → scene → outline → fog → transparent objects → bloom → palette → upscale.

## 1. Building Blocks Diff

### Added

- `scenePass` (render-pass) — draws color, normal, surface ID and depth in one step, then the hidden parts of trucks (R6, R8)
- `src/render/surface-material.ts` — the shared toon material of arena, props and trucks, with cloud shadows and surface ID (R6, R7); contract skipped: the dev went directly to the implementation
- `outlinePass` (render-pass) — silhouettes and highlights in palette colors (R6)
- `fogPass` (render-pass) — low fog from the depth, clear near the player (R3)
- `bloomPass` (render-pass) — blur of the emissive surfaces at the art resolution (R4)
- `palettePass` (render-pass) — last color step, with a dither only where fog, smoke or floor light is (R10); contract skipped for the same reason
- `src/render/palette-lookup.ts` — palette to lookup texture in OKLab, with unit tests (R10)
- `src/render/rain.ts` — instanced streaks and splashes around the camera (R2)
- `src/render/light-shafts.ts` — instanced additive quads below the lamps (R5)
- `src/render/prop-geometry.ts`, `src/render/props-view.ts` — the shapes, and one instanced mesh for each type (R9)
- `src/data/arena-props/junkyard.json` (data-file) — places of props and lamps; the sim does not read it (R5, R9)
- `src/render/light-budget.ts` — gives four lights to the nearest lamps and two to the nearest truck rears (R11)
- `e2e/look.spec.ts` — reads the pixels of a frame and compares them with the palette (R10)

### Modified

- `src/render/renderer.ts` — the new pass order; it loses the addon and the outline patch
- `src/render/arena-view.ts` — `ink`, `navy` and `chrome` instead of magenta ramps, cyan blocks and neon wall lines; a ground behind the walls (R1, R9)
- `src/render/truck-view.ts` — the shared material, a silhouette mesh, and no own point light (R7, R8, R11)
- `src/render/floor-effects.ts`, `floor-effects.frag` — the clouds move to the shared material (R7)
- `src/render/follow-camera.ts` — only the reason for the small depth range changes
- `src/data/render.json` (data-file) — groups for fog, bloom, shafts, rain, silhouette and dither; the panel shows them automatically (R12)
- `docs/game/rendering.md`, `docs/shortcuts.md`, `docs/decisions.md` — the new pipeline, and the end of the exception D010

### Deleted

- `src/render/passes/outline-color.ts`, and the use of `RenderPixelatedPass`

## 2. Design Decisions

- **Where the palette applies** (the dev selected A). **A:** light and effects use free colors, and `palettePass` maps each pixel to the nearest palette color. **B:** each material selects a step of its own ramp, and effects only move the step. A is one step for all objects, and new effects need no extra work, but a mixed color can jump to a different ramp. B keeps each ramp clean, but each material, light and effect needs its own shader.
- **Some lamps hang on cables high above the arena** (the dev selected it). The camera shows only approximately 32 × 30 m, so lamps behind the walls are not visible from the center. They are only visual. Rejected: all lamps behind the walls.
- **One scene draw for color, normal and ID.** Transparent objects draw after the outline, so small flames get no dark line. Rejected: a second draw for the normals, as in the addon, because it doubles the draw calls.
- **The lookup texture is made at the start.** It is always equal to the palette file. Rejected: an offline script ([rendering.md](../../docs/game/rendering.md)), because its output can become old.
- **No `SimEvent`.** Rain, fog and lights read only the state and the tick. Nothing goes back to the sim.

## 3. Boundaries

### ✅ Always (proceed without asking)

- Create the files in section 1, with unit tests for `palette-lookup.ts` and `light-budget.ts`
- Select start values, add them to `src/data/render.json`, and report them
- Remove the rows of `docs/shortcuts.md` that this feature solves

### ⚠️ Ask First (needs human approval)

- Add or change a color in `src/data/palettes/neon-night.json`
- Change `src/data/truck-paint/default.json` or `src/render/truck-geometry.ts`
- Change `src/data/camera.json`, `src/render/art-resolution.ts`, `package.json` or `eslint.layers.mjs`
- Start the next milestone before the dev played the build

### 🚫 Never (hard stops)

- Change `src/sim/`, `src/data/arenas/junkyard.json` or the golden hash
- Write a hexadecimal color in `src/render/`, or add a pass after `palettePass` that makes new colors
- Use a file from a model kit in `public/assets/`
