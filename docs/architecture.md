# Architecture

Monster Truck Derby is a browser game with a deterministic simulation at its center. The simulation does not know how
the game looks or sounds. All other layers read it. This makes three things possible: tests without a browser, replays,
and online multiplayer.

## Core Technologies

- **Three.js** for rendering, without react-three-fiber
- **Rapier** (`@dimforge/rapier3d-deterministic-compat`) for physics
- **React 19** for the menus, the HUD and the shell
- **Zustand** for the state of the UI
- **TypeScript**, **Vite 8**
- **Vitest 4** for unit, sim and component tests
- **Playwright** for E2E and visual tests
- **lil-gui** and **stats.js** for debug tools

## Project Structure

Folders with a star do not exist yet. The phase that needs them creates them.

```
.
├── e2e/               # Playwright journeys, visual tests, page objects
├── public/assets/ *   # models, audio, fonts, each pack with its License.txt
├── server/relay/      # The online relay: adapters for Cloudflare and Node
├── specs/             # Feature specs and lessons
└── src/
    ├── app/           # React root, GameCanvas
    ├── game/          # Connects the layers, owns the frame loop
    ├── sim/           # Game rules and physics, pure TypeScript
    │   ├── vehicle/   # Vehicle controller, assists
    │   ├── combat/ *  # Damage, crush, parts
    │   ├── ai/ *      # Bots
    │   ├── modes/ *   # Round flow, winner
    │   └── math/      # det.ts, deterministic math
    ├── net/           # Online: rules of the relay, messages, prediction, rollback
    ├── render/        # Three.js: scene, passes, camera, effects
    ├── audio/         # Web Audio
    ├── input/         # Keyboard, gamepad, touch, key bindings
    ├── ui/            # Menus, HUD, results, stores
    ├── debug/         # Tuning panel, stats, physics lines (dev only)
    ├── data/          # JSON: palettes, trucks, arenas, tuning
    ├── lib/           # Generic helpers
    ├── types/         # Generic TypeScript types
    └── test-lib/      # Test fixtures and helpers
```

## Dependency Rule

| Layer     | Can import from                                                        |
| --------- | ---------------------------------------------------------------------- |
| `app/`    | `game/`, `ui/`, shared                                                 |
| `game/`   | `sim/`, `net/`, `input/`, `render/`, `audio/`, `ui/`, `debug/`, shared |
| `debug/`  | `sim/`, `render/`, shared                                              |
| `net/`    | `sim/`, shared                                                         |
| `input/`  | `sim/`, shared                                                         |
| `render/` | `sim/`, shared                                                         |
| `audio/`  | `sim/`, shared                                                         |
| `ui/`     | shared                                                                 |
| `sim/`    | shared                                                                 |
| `data/`   | `lib/`, `types/`                                                       |
| `lib/`    | `types/`                                                               |
| `types/`  | nothing                                                                |

"Shared" is `data/`, `lib/` and `types/`.

Each library has an owner. Only the owner can import it:

| Library                                   | Owner               |
| ----------------------------------------- | ------------------- |
| `three`                                   | `render/`, `debug/` |
| `@dimforge/rapier3d-deterministic-compat` | `sim/`              |
| `react`, `react-dom`                      | `app/`, `ui/`       |
| `zustand`                                 | `ui/`               |
| `lil-gui`, `stats.js`                     | `debug/`            |

[`eslint.layers.mjs`](../eslint.layers.mjs) enforces the two tables. Tests and `src/test-lib/` are exempt, because a
test can need more than one layer. `madge` finds circular dependencies.

`ui/` does not import `sim/`, because the UI shows a HUD snapshot and not the sim state. `game/` makes that snapshot.

## Data Flow

```text
 keyboard ─► input/ ──┐
                      ├─► InputCommand[] ─► sim.step() ─┬─► prev / curr state ─► render/
 bots (in sim/ai) ────┘                                 ├─► SimEvent[] ─► render/, audio/
                                                        └─► HUD snapshot, ≤10 Hz ─► ui/
```

- **Commands go in.** `InputCommand` is the only input of the sim. The player, the bots and, later, the network make
  the same command.
- **State comes out.** The renderer interpolates between the previous state and the current state.
- **Events come out.** A `SimEvent` tells the other layers about something that occurred one time: a hit, a detached
  part, an elimination, a pickup.
- Nothing goes back. If an effect must change the match, it is a game rule and belongs in `sim/`.

## Frame Loop

The sim runs at 60 ticks each second. The screen can run at a different rate. `FixedStepClock` in
[`src/game/fixed-step-clock.ts`](../src/game/fixed-step-clock.ts) adds the real time to an accumulator and starts one
sim step for each full tick. The remainder gives `alpha`, and the renderer interpolates with it. This is the method of
Glenn Fiedler, "Fix Your Timestep!".

The clock limits a frame to 0.25 s. Without the limit, a slow frame causes more steps, and more steps make the next
frame slower. Thus, the match becomes slower on a machine that is too slow, but it stays correct.

## The React Shell

React owns the screens. It does not own the game.

- `GameCanvas` creates a `Game` in an effect and calls `game.dispose()` on unmount. You can call `dispose()` more than
  once. `StrictMode` mounts the component two times in development, so `dispose()` must free everything.
- `Game` owns its `requestAnimationFrame`. React does not render for each frame.
- A Zustand enum holds the current screen. There are few screens and no URLs for them, so there is no router.

**Why not react-three-fiber?** The game needs a render pipeline with many passes, a sim that runs in Node, and one
explicit loop. Vanilla Three.js keeps these explicit. react-three-fiber adds a layer that we would go around.

## State

| State                         | Owner                                         |
| ----------------------------- | --------------------------------------------- |
| Match: trucks, HP, timers     | `sim/`, in the serialized state               |
| Round flow (countdown, end)   | `sim/modes/`, a pure TypeScript state machine |
| Camera, particles, hitstop    | `render/`, never read by the sim              |
| Current screen, settings, HUD | Zustand stores in `ui/stores/`                |
| Local state of a component    | React state                                   |

We do not use XState. The states of a round and of a bot are part of the sim state. They must be serializable and
deterministic, and they must not allocate in each tick. A field with a union type and one function do this.

## Entities

Entities are plain data with an `EntityId`, in arrays sorted by id. There is no class hierarchy, and no entity has
render code. The renderer keeps its own `Map<EntityId, Object3D>`. A match has fewer than 200 entities, so an ECS
library is not necessary.

## Mutation and Allocation

The usual rule is immutability. Code that runs each tick or each frame is the exception. Each allocated object becomes
garbage, and garbage collection causes frames that are too long. Thus, this code changes its state in place and reuses
scratch objects.

## Performance Budget

The target is 60 fps on a laptop with an integrated GPU at 1080p, with 8 trucks, 160 debris bodies and 300 particles.

| Part           | Limit                                     |
| -------------- | ----------------------------------------- |
| Sim step       | 4 ms                                      |
| Render, CPU    | 6 ms, fewer than 250 draw calls           |
| Each post pass | approximately 1.5 ms at 480×270           |
| Allocation     | none in code that runs each tick or frame |

## No Barrels, No `utils/`

- Do not add an `index.ts` that only re-exports. Use direct imports. Barrels hide cycles and stop tree-shaking.
- Do not add `utils/` folders. A helper for one layer is in that layer. A generic helper is in `lib/`.

## Debug Tools

They exist only in development, behind `import.meta.env.DEV`.

- lil-gui changes the tuning live. Copy the good values to `src/data/` manually.
- `stats.js` shows the frame rate in the top left corner.
- Keys: F2 physics lines, F3 pixel pipeline off, F4 free camera.

URL parameters set the start state. `?seed=123` sets the generator of the sim, and an invalid or missing seed gives 1. `?dummies` is a test match: 3 bots stand still in a row near the middle (`match.json` `dummySpawns`).
`bots=7` comes in Phase 4 and `replay=<file>` in Phase 6. F4 comes after Phase 1.

## Architecture Checklist

- [ ] The result of a match does not change if you remove code outside `sim/`.
- [ ] No layer except `game/` connects two other layers.
- [ ] New state that has an influence on the match is in the serialized state.
- [ ] No new allocation in code that runs each tick or each frame.
- [ ] New gameplay numbers are in `src/data/`.
- [ ] Each new Three.js resource and each Rapier world has a `dispose()` path.
