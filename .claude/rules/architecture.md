---
paths:
  - "src/**"
---

# Architecture Rules

## Layers

| Layer     | Contains                                      | May import from                                                        | Owns the library                          |
| --------- | --------------------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------- |
| `app/`    | React root, `GameCanvas`                      | `game/`, `ui/`, shared                                                 | `react`, `react-dom`                      |
| `game/`   | Connection of the layers, frame loop          | `sim/`, `net/`, `input/`, `render/`, `audio/`, `ui/`, `debug/`, shared | —                                         |
| `sim/`    | All game rules, physics, bots                 | shared                                                                 | `@dimforge/rapier3d-deterministic-compat` |
| `net/`    | Online: relay rules, messages, rollback       | `sim/`, shared                                                         | —                                         |
| `input/`  | Keyboard → `InputCommand`                     | `sim/` (types), shared                                                 | —                                         |
| `render/` | Three.js scene, passes, camera, effects       | `sim/` (types), shared                                                 | `three`                                   |
| `audio/`  | Web Audio                                     | `sim/` (types), shared                                                 | —                                         |
| `ui/`     | Menus, HUD, results, stores                   | shared                                                                 | `react`, `zustand`                        |
| `debug/`  | Tuning panel, stats, physics lines (dev only) | `sim/`, `render/`, shared                                              | `lil-gui`, `stats.js`                     |

"Shared" is `data/`, `lib/` and `types/`. `eslint.layers.mjs` enforces this table. The reasons are in `docs/architecture.md`.

## Rules

- A game rule belongs in `sim/`. If the result of a match changes when you remove the code, the code is a game rule.
- `render/`, `audio/` and `ui/` read the sim. They never write to it.
- Two layers that must work together meet in `game/`.
- `input/`, `render/` and `audio/` import types and constants from `sim/`, not its systems.
- Keep related files together: source and test.
- No `index.ts` that only re-exports. No `utils/` folder.
- Before you write a generic helper, list `src/lib/` and `src/types/`. Use again what exists.
