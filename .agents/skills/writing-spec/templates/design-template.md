---
schema_version: 1
id: NNN-feature-name
artifact: design
status: draft # draft / review / approved / implementing / done / archived
author:
created: YYYY-MM-DD
last_updated: YYYY-MM-DD
---

# [Feature Name] — Design

<!-- This file is the APPROACH layer: which building blocks change, key decisions, and the agent's lane. Do NOT define building block internals — reference name + type only. -->

## 1. Building Blocks Diff

<!-- REQUIRED. The core of the design. List every building block that is ADDED, MODIFIED, or DELETED. Reference by name and type — do NOT define implementation internals. Internals live in the building-blocks catalog (`.agents/skills/building-blocks/rules/{name}.md`) and existing code. -->

<!-- Use building block types from the catalog (e.g., sim-system, sim-event, bot-behavior, render-pass, data-file, store, pure-component). For changes that don't map to a typed building block, use the target file path + a short description instead. -->

<!-- A block that hit a complexity signal in Phase 2 either appends a contract link or records why a contract was skipped:
- `chargeTarget` (bot-behavior) — see `contracts/charge-target.md`
- `hudStore` (store) — contract skipped: shape is flat
-->

### Added

<!-- Example:
- `burnTrucks` (sim-system) — damages trucks that are below the fire limit
- `smokePass` (render-pass) — draws smoke for trucks with low HP
- `src/data/burn.json` (data-file) — fire limit and damage
-->

### Modified

<!-- Example:
- `src/sim/sim.ts` — call `burnTrucks` after the damage system
- `hudStore` (store) — add `isBurning`
-->

### Deleted

<!-- Example:
- `DamageFlash` (pure-component) — replaced by the smoke
-->

## 2. Design Decisions

<!-- REQUIRED for non-trivial features. Document key choices with brief rationale. For each decision, state what you chose, what you rejected, and why. If the agent proposed alternatives during the design phase, capture the winner here. -->

<!-- OPINIONATED CALL: Keep this section short — 2-4 decisions max. If you need more, the feature should probably be split. -->

<!-- Example:
- **Owner of the fire state**: derive it from the HP, do not store a flag — one source of truth, and no extra data in the snapshot.
- **Smoke**: instanced quads with a Bayer discard, not alpha blending — no sorting, and only palette colors.
-->

## 3. Boundaries

<!-- REQUIRED. Three-tier classification. Be specific — file paths, module names, not vague categories. -->

### ✅ Always (proceed without asking)

<!-- Example:
- Create new files in `src/sim/combat/`
- Add sim tests next to the systems
-->

### ⚠️ Ask First (needs human approval)

<!-- Example:
- Change `InputCommand` or `SimEvent` in `src/sim/types.ts`
- Add new dependencies to package.json
- Update the golden hash
-->

### 🚫 Never (hard stops)

<!-- Example:
- Import `three` or `react` in `src/sim/`
- Change the version of `@dimforge/rapier3d-deterministic-compat`
- Remove or disable existing tests
-->
