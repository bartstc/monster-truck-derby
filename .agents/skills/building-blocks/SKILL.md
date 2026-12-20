---
name: building-blocks
description: Building block catalog for the game — typed patterns for sim systems, sim events, bot behaviors, render passes, data files, components, effects, and stores. ALWAYS read the relevant rule file before creating or modifying any building block in src/. This includes spec implementation (read rule files for every block in the Building Blocks Diff), new feature work, refactoring, and architectural decisions.
---

# Building Blocks

Typed catalog of building blocks used in this project. Each block has a fixed name, layer, composition rules, and canonical example.

## How to Use

Read the rule file for each block you are about to implement. The summaries below are for routing — the rule files contain the full pattern. The layers and their allowed imports are in `docs/architecture.md`.

## Where does it go?

| The code…                                                   | Block                                  |
| ----------------------------------------------------------- | -------------------------------------- |
| changes the result of a match                               | `sim-system`                           |
| tells the render, audio or UI layer that something occurred | `sim-event`                            |
| decides what a bot does                                     | `bot-behavior`                         |
| changes pixels but not the result of a match                | `render-pass`, or a class in `render/` |
| is a number, color, key or spawn point that you can tune    | `data-file`                            |
| is a menu, the HUD or the results screen                    | `pure-component`, then `store`         |

## Block Catalog

### Simulation

| Block          | Layer     | Summary                                                                                        | File                    |
| -------------- | --------- | ---------------------------------------------------------------------------------------------- | ----------------------- |
| `sim-system`   | `sim/`    | Function that changes the sim state for one tick. Deterministic, no allocation, ascending ids. | `rules/sim-system.md`   |
| `sim-event`    | `sim/`    | Member of the `SimEvent` union. The only way that the sim tells other layers about a moment.   | `rules/sim-event.md`    |
| `bot-behavior` | `sim/ai/` | Function from a read-only view, memory and rng to an `InputCommand`. Never calls physics.      | `rules/bot-behavior.md` |
| `value-object` | `sim/`    | Static-method classes grouping domain logic for a single concept. Namespace, not instance.     | `rules/value-object.md` |

### Presentation

| Block         | Layer            | Summary                                                                                        | File                   |
| ------------- | ---------------- | ---------------------------------------------------------------------------------------------- | ---------------------- |
| `render-pass` | `render/passes/` | Full-screen step of the pixel pipeline at art resolution. Nearest filter, palette colors only. | `rules/render-pass.md` |

### Data

| Block       | Layer   | Summary                                                               | File                 |
| ----------- | ------- | --------------------------------------------------------------------- | -------------------- |
| `data-file` | `data/` | JSON file for tunable numbers, with the type that its consumer reads. | `rules/data-file.md` |

### State Management

| Block      | Layer        | Summary                                                                                            | File                |
| ---------- | ------------ | -------------------------------------------------------------------------------------------------- | ------------------- |
| `store`    | `ui/stores/` | Zustand store for UI state — small, selector-only subscriptions. The game writes at 10 Hz maximum. | `rules/store.md`    |
| `provider` | `ui/`        | Thin React Context wrapper for dependency injection. Rare here: prefer props or a store.           | `rules/provider.md` |

### Component Patterns

| Block                | Layer         | Summary                                                                                | File                          |
| -------------------- | ------------- | -------------------------------------------------------------------------------------- | ----------------------------- |
| `pure-component`     | `ui/`         | Props in, JSX out. No side effects, no internal state beyond `useMemo`.                | `rules/pure-component.md`     |
| `compound-component` | `ui/`         | Dot-notation sub-components. Composition over configuration — no boolean prop toggles. | `rules/compound-component.md` |
| `error-boundary`     | `app/`        | Shows a fallback when the game or a screen throws.                                     | `rules/error-boundary.md`     |
| `named-effect`       | `app/`, `ui/` | Named function expressions in `useEffect`. Intent visible at a glance.                 | `rules/named-effect.md`       |

Default to `pure-component`. Climb to `compound-component` only when a component grows a prop per shape, or when callers need a layout that the props did not anticipate.

## Rules

- Block files live in `rules/` — one file per block.
- Each file contains: description, constraints, and a canonical code example.
- Block names are stable identifiers referenced in specs and task breakdowns.
- The example code shows the pattern. The files in the example do not necessarily exist yet.
