---
schema_version: 1
id: 005-one-truck
artifact: tasks
status: approved
author: bartstc
created: 2026-12-20
last_updated: 2026-12-20
---

# One Truck — Tasks

## 1. Task Breakdown

### Milestone 1 — Drive (stop at the end, the dev plays)

1. [S] Create the truck, arena, camera and key data — `src/data/` (R1, R3, R9, R11, R14)
2. [S] Create `det.ts` with tests, only with the functions that task 4 and 5 need — `src/sim/math/det.ts` (R3, R7)
3. [S] Create the world, arena, truck and state, with async creation and `dispose()` — `src/sim/sim.ts`, `src/sim/types.ts`, `src/sim/arena.ts`, `src/sim/vehicle/truck.ts`, `src/test-lib/run-sim.ts` (R9, R14)
4. [S] Create `driveTruck` with sim tests — `src/sim/vehicle/drive.ts` (R1, R2, R3, R4)
5. [S] Create `applyAssists` with sim tests — `src/sim/vehicle/assists.ts` (R5, R6, R7, R8)
6. [P] Create the keyboard input with tests — `src/input/keyboard.ts` (R1–R5, R8)
7. [P] Create the views, the light with a shadow, and the follow camera — `src/render/` (R10, R11)
8. [S] Connect all parts and the async start — `src/game/game.ts`, `src/app/GameCanvas.tsx` (R1–R11)
9. [S] Create the tuning panel and the physics lines — `src/debug/` (R12, R13)

### Milestone 2 — Look (stop at the end, the dev judges the picture)

10. [S] Add the snap with unit tests — `src/render/follow-camera.ts` (R15)
11. [S] Add `RenderPixelatedPass`, `upscalePass` and F3 — `src/render/renderer.ts`, `src/render/passes/upscale-pass.ts` (R15, R16)
12. [P] Create the tire tracks — `src/render/tire-tracks.ts` (R17)
13. [P] Add the `chrome` ramp, the paint maps and `paint-map.ts` with tests — `src/data/palettes/neon-night.json`, `src/data/truck-paint/default.json`, `src/render/paint-map.ts` (R23)
14. [S] Create the body: hood, cabin, sides, arches, nose, rear, roof bar — `src/render/truck-geometry.ts` (R22, R23)
15. [S] Create the wheels, the axles and the shock absorbers, and connect them to the suspension — `src/render/truck-geometry.ts`, `src/render/truck-view.ts` (R22, R24)
16. [S] After task 11, compare the truck with the reference pictures from 8 directions, and correct the details that flicker — `src/render/` (R22, R23)

### Milestone 3 — Rest

17. [P] Create the engine sound — `src/audio/engine-sound.ts`, `src/data/engine-sound.json` (R18)
18. [P] Read the seed, with tests — `src/game/match-params.ts`, `src/sim/sim.ts` (R19)
19. [P] Add `stats.js` — `src/debug/frame-stats.ts` (R20)
20. [S] Create the scripted match (throttle, steer, handbrake, boost, ramp, flip) and the hash test, then ask for approval of the hash — `src/test-lib/determinism.ts`, `src/sim/determinism.test.ts` (R21)

## 2. Error & Edge Cases

- GIVEN the menu, WHEN `StrictMode` unmounts the canvas before Rapier is ready, THEN no second loop, canvas or world remains.
- GIVEN a failed start of Rapier or WebGL, WHEN the match starts, THEN the fallback of `App` appears.
- GIVEN a held key, WHEN the window loses the focus, THEN the keyboard releases all keys.
- GIVEN W and S at the same time, or A and D, WHEN the keyboard makes a command, THEN the value is 0.
- GIVEN the Space key or an arrow key, WHEN the match runs, THEN the page does not scroll.
- GIVEN a hidden tab, WHEN the player returns, THEN the sim continues without a jump of more than 0.25 s.
- GIVEN a truck on its roof at a wall, WHEN the self-right runs, THEN the truck stays inside the arena.
- GIVEN an invalid or missing `seed`, WHEN the match starts, THEN the sim uses the default seed 1.
- GIVEN an `AudioContext` that the browser blocked, WHEN the user presses a key, THEN the sound starts.
- GIVEN a teleport of the truck (Respawn), WHEN the next frame renders, THEN no interpolation and no track crosses the arena.

## 3. Acceptance Criteria

- [x] Milestone 1: the dev drives, drifts, jumps from the ramp, and decides about the jump (key E).
- [ ] Milestone 2: a recording of 10 s shows no shimmer on static geometry at a stable 60 fps, the tracks fade, and the dev accepts the truck with the checklist in [truck-look.md](../../docs/game/truck-look.md).
- [x] Milestone 3: the golden hash test passes in Node.

## 5. References

- Before implementing each building block, read `.agents/skills/building-blocks/rules/{type}.md` for its type.
- Before implementing a block that has a contract in `contracts/`, read that contract in addition to its rule file.
- Before writing a test, read `.agents/skills/test-building-blocks/rules/{type}.md`. The scripted match must not import from Node, so that a browser can run it in Phase 6. Only the test file calculates the MD5.
- [physics.md](../../docs/game/physics.md), [rendering.md](../../docs/game/rendering.md), [truck-look.md](../../docs/game/truck-look.md), [audio.md](../../docs/game/audio.md), [characters.md](../../docs/game/characters.md)
