---
schema_version: 1
id: NNN-feature-name
artifact: contract
block: blockName
block_type: store # building block type from the catalog, or "custom" if none
author:
created: YYYY-MM-DD
last_updated: YYYY-MM-DD
---

# [blockName] — Contract

<!-- A contract captures the design of ONE complex block. It exists only because the block hit ≥1 signal. Pseudocode / structured shape only — NO production code, NO full TypeScript interfaces. A contract's lifecycle is its parent spec's; it has no own status. Cap: ≤80 lines. -->

## 1. Design Problem

<!-- REQUIRED. 2-3 sentences: what is ambiguous or complex about this block, which signal(s) it hit, and why getting the shape right matters. -->

<!-- Example:
The bot brain moves through 5 states with timers and a target that can be eliminated (signals 1, 3). A wrong transition leaves the bot against a wall for the rest of the match.
-->

## 2. Shape

<!-- REQUIRED. Structure by the signal(s) the block hit — a block may hit several. Pick the relevant outline(s). Lead with inputs → outputs → key behaviors. Pseudocode / outline only. -->

<!-- stateful — states, events, transitions/guards:
- states: selectTarget, charge, ram, recover, unstick
- transitions: selectTarget --(target found)--> charge; charge --(dist < 6 m)--> ram; ram --(hit)--> recover; recover --(0.6 s)--> selectTarget; any --(stuck 1.5 s)--> unstick

- guards: ram requires a target that is not eliminated
  -->

<!-- data shape — fields, derived values, invariants:
- fields: parts[] (kind, hp, attached), hp
- derived: smokeLevel = f(hp / maxHp)
- invariant: a detached part has hp 0 and never attaches again in the match
-->

<!-- logic — operations (signatures), rules, edge cases:
- crushTruck(attacker, defender) -> damage: needs height, fall speed and a wheel on the roof
- edge: a second contact in the same 0.4 s does no damage
-->

<!-- coordination — the seam: who calls what, with what payload:
- the sim emits `hit` with `crush: true`
- render, audio and camera each read the event after the step; none of them writes to the sim
-->

## 3. Rationale

<!-- REQUIRED. What was chosen and rejected for THIS block's shape, briefly. Block-scoped only — cross-block decisions stay in design.md Design Decisions; do not duplicate. -->

<!-- Example:
Chose a flat state enum with one timer over a behavior tree — five states, and one state at a time.
-->

## 4. Open Questions

<!-- OPTIONAL. Unresolved decisions that block implementation of THIS block. Remove when resolved. -->

<!-- Example:
- [ ] Does a bot keep its target after it recovers?
-->
