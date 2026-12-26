# Monster Truck Derby

A browser game: one arena, monster trucks, the player against bots, and the last truck wins. It is low-resolution 3D that looks like pixel art. React is only a thin shell around the game.

## Read First

`docs/` is the product brain: the state, the decisions and the known limits of the game. Read it before you search the code for a reason.

- `docs/README.md` — the index, and the rules to maintain it
- `docs/decisions.md` — what we decided, why, and what we rejected
- `docs/shortcuts.md` — what is temporary, incomplete or not verified
- `docs/architecture.md` — the layers, the frame loop and the data flow
- `docs/game/roadmap.md` — the phases. Current phase: **7**
- The file for your task in `docs/game/`: `rendering`, `physics`, `bot-ai`, `multiplayer`, `audio`, `game-design`, `characters`

## Stack

TypeScript, Vite 8, Three.js, Rapier (`@dimforge/rapier3d-deterministic-compat`), React 19, Zustand. Debug tools: lil-gui, stats.js. Testing: Vitest, Playwright. The test strategy is in `docs/tests/README.md`.

## Commands

- `pnpm dev` — start the dev server (port 5173)
- `pnpm relay` — start the online relay for local play (port 8787)
- `pnpm relay:cloudflare` — start the Cloudflare version of the relay on this computer
- `pnpm relay:deploy` — deploy the relay to Cloudflare, only when the dev asks
- `pnpm typecheck` — do a type check of all sources (src, e2e, tests)
- `pnpm lint --fix` — run lint and fix automatically
- `pnpm test` — run the unit, sim and component tests
- `pnpm test:e2e` — run Playwright E2E (headless, Chromium and Firefox)
- `pnpm test:visual:docker` — run visual regression tests in the pinned container
- `pnpm madge:circular` — find circular dependencies
- `pnpm build` — make the production build

Package manager: only PNPM. Path alias: `@/*` → `src/`.

## Game Invariants

Never break these rules. If a task needs an exception, stop and ask.

1. `src/sim/` imports nothing from Three.js, React, the DOM, `render/`, `ui/` or `audio/`.
2. The sim advances only through `sim.step(commands)` with `DT = 1/60`. The sim has no real time and no `Math.random`.
3. The sim does not use `Math.sin`, `Math.cos`, `Math.atan2`, `Math.pow` or `**`. Use `src/sim/math/det.ts`. `Math.sqrt` is permitted.
4. The player and the bots make the same `InputCommand`. Bots never call the physics API.
5. The sim iterates entities in ascending `EntityId`.
6. React never renders for each frame. The game writes the HUD snapshot to Zustand at 10 Hz or less.
7. Code that runs each tick or each frame allocates no objects. Reuse scratch objects.
8. The scene renders at 480×270 with an integer upscale. The camera is orthographic and snapped. No MSAA, mipmaps or linear filtering.
9. Each color on the screen comes from the active palette in `src/data/palettes/`. The palette pass is the last color step (D041).
10. Each asset is CC0, MIT, or royalty-free without attribution. It has a row in `ASSETS.md` and a `License.txt` next to it.
11. The Rapier version is exact. A new version needs a new golden hash and the approval of the dev.
12. Gameplay numbers are in `src/data/*.json`, not in code. If you are not sure about a value, expose it in lil-gui and report the value that you selected.

Lint enforces 1, 2 and 3. The golden hash test finds most errors in 2 to 5.

## Core Principles

- **Simplicity first** — make each change as simple as possible. Change as little code as possible. Choose the boring solution.
- **Surgical changes** — change only what the task needs. Do not refactor, reformat or "improve" the code near your change. Remove only the orphans that your own changes make.
- If you are not sure about requirements or business logic, ask the developer. Never assume.
- For changes of more than 300 LOC or more than 3 files, ask for confirmation before you continue.
- Stay in the context of the current task. If a fresh start is necessary, tell the dev.
- Change `InputCommand`, `SimEvent` or the golden hash only with explicit approval.
- Use git commands only when the dev explicitly asks.

## Communication

- Work silently between tool calls. Your first text in a turn is a result or a question.
- Stop and report in these cases:
  - Different readings of the requirements or code give different code.
  - You checked 3 or more places and did not find the answer to the same question.
  - Your approach failed two times.
- In the report, write one line about what is not clear, the options, and what you need from me. Then wait. Never choose an interpretation silently.
- Keep reports, options and summaries very concise, with high information density. But write full sentences in Simplified Technical English (`docs/writing-style.md`).
- Final reply: the outcome first. Then the assumptions, risks and commands to run, if there are any.
- Always report these items in full: errors, failed tests, security or data-loss risks, and confirmations before destructive actions.

## Workflow

**1. Plan Mode Default**

- Enter plan mode for each task that is not trivial (3 or more steps, or architectural decisions).
- If something goes wrong, STOP and make a new plan immediately. Do not continue.

**2. Self-Improvement Loop**

- A correction can show an error that will probably occur again: you made it again, or you made it although a rule, doc or warning exists. Then add a lesson to the end of the `## Inbox` of `specs/lessons.md` (`Status: new`, the template is in the file). If you are not sure, ask: `Record as lesson? <one-line summary>`
- End that reply with one line: `Lesson captured: L<NNN> — <title> (untriaged)`
- Never edit rules, skills or docs because of a lesson. Product knowledge is different: refer to "Product Brain". The dev promotes lessons with `/triage-lessons`.

**3. Verification On Demand**

- Do not run typecheck, lint or tests, and do not add verification steps to plans, unless the dev asks.
- Report the real output. A step that you did not run is `SKIPPED`, never `PASS`.

- The dev judges feel and look. For a visual change, say what to look at and how to start it.

**4. Demand Elegance (Balanced)**

- For changes that are not trivial, ask: "Is there a more elegant solution?"
- If a fix seems like a hack, ask: "With all that I know now, what is the elegant solution?" Then implement it.
- Do not do this for simple fixes. Do not over-engineer.

**5. Autonomous Bug Fixing**

- When you get a bug report, fix it. Do not ask for help.
- Use logs, errors and failed tests to find the cause. The developer must not need to change context.

**6. Spec-Driven Development**

- A spec is optional. Write one with the `writing-spec` skill only when the developer asks for it.
- When you implement a spec that exists, read the `building-blocks` rule file for each block in the Building Blocks Diff before you write code. That rule file is the canonical pattern. Do not examine existing files to find patterns. Read existing files only for integration points (imports, symbols, types).
- If a rule file is missing or not clear, report the gap. Do not examine the codebase instead.
- Do not do this when the developer opts out.

**7. Product Brain**

- Keep `docs/` correct in the same task as the code. This is part of the task, and you do not need to ask.
- Record a decision in `docs/decisions.md`. Record a shortcut, a limit or an unverified assumption in `docs/shortcuts.md`. If a system changes, correct its file in `docs/game/` or `docs/architecture.md`.
- Use `Proposed` for a decision that the dev did not confirm. Never change or contradict an `Accepted` decision without approval.
- Do not write docs for a small fix that changes no decision, limit or described behavior.
- End the final reply of a task that changes code with one line: `Docs: <files that you updated>` or `Docs: no change needed`.

## Conventions

- Use `AIDEV-NOTE:`, `AIDEV-TODO:` and `AIDEV-QUESTION:` anchors near code that is not trivial. This is an exception to the rule of no comments.
