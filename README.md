# Monster Truck Derby

A browser game: heavy, bouncy monster trucks crash into each other in a neon arena at night, and the last truck wins. It is
real 3D at 480×270, drawn to look like pixel art.

**Status:** the repository is ready for Phase 1. The app shows a menu and an empty canvas. There is no truck yet. The
phases are in [`docs/game/roadmap.md`](docs/game/roadmap.md).

## How it works

- **A deterministic simulation.** All game rules run at 60 ticks each second in pure TypeScript with
  [Rapier](https://rapier.rs/). The same seed and the same commands give the same match. This gives fast tests, replays
  and a path to online play.
- **A pixel-art renderer.** [Three.js](https://threejs.org/) draws with an orthographic camera that snaps to the pixel
  grid, a fixed palette and an integer upscale.
- **A thin React shell.** React draws the menus and the HUD. It does not render for each frame.

Read more in [`docs/architecture.md`](docs/architecture.md).

## Start

The included [devcontainer](https://code.visualstudio.com/docs/devcontainers/containers) has the correct versions of Node
and PNPM.

```
pnpm install
pnpm dev
```

Then open `http://localhost:5173`.

## Commands

| Command                   | Description                                               |
| ------------------------- | --------------------------------------------------------- |
| `pnpm dev`                | Dev server on port `5173`                                 |
| `pnpm build`              | Production build                                          |
| `pnpm typecheck`          | Type check of all sources                                 |
| `pnpm lint`               | Lint, with the layer boundaries and the determinism rules |
| `pnpm madge:circular`     | Check for circular dependencies                           |
| `pnpm test`               | Unit, sim and component tests                             |
| `pnpm test:coverage`      | The same tests with a coverage report                     |
| `pnpm test:e2e`           | E2E tests in Chromium and Firefox                         |
| `pnpm test:visual:docker` | Visual tests in the pinned container (needs Docker)       |
| `pnpm test:visual:update` | Make the visual baselines again in the container          |

## Structure

```
src/app      React root
src/game     Connects the layers, frame loop
src/sim      Game rules, physics, bots
src/render   Three.js
src/ui       Menus, HUD, stores
src/data     Palettes, tuning
e2e          Playwright tests
docs         Architecture, game docs, test practices
specs        Feature specs, lessons
```

## Documentation

[`docs/README.md`](docs/README.md) is the index. The directory contains the state, the
[decisions](docs/decisions.md) and the [known limits](docs/shortcuts.md) of the game. Agents and developers update it
with the code.

- Game: [design](docs/game/game-design.md), [rendering](docs/game/rendering.md), [physics](docs/game/physics.md),
  [bots](docs/game/bot-ai.md), [multiplayer](docs/game/multiplayer.md), [audio](docs/game/audio.md)
- Tests: [`docs/tests/README.md`](docs/tests/README.md)
- AI-assisted development: [`docs/coding-harness.md`](docs/coding-harness.md),
  [`docs/spec-driven-development.md`](docs/spec-driven-development.md)

## Assets

The game uses only assets with a CC0, MIT or royalty-free license. [`ASSETS.md`](ASSETS.md) lists each one.

## License

[MIT](LICENSE)
