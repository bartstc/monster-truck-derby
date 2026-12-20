---
schema_version: 1
id: NNN-feature-name
artifact: tasks
status: draft # draft / review / approved / implementing / done / archived
author:
created: YYYY-MM-DD
last_updated: YYYY-MM-DD
---

# [Feature Name] — Tasks

<!-- This file is the SEQUENCING layer: ordered work, edge cases, acceptance, and unresolved questions. Every task must trace back to a requirement ID from requirements.md. -->

## 1. Task Breakdown

<!-- REQUIRED. Ordered list of independently testable tasks. Each task references one or more building blocks from design.md (section 1) and traces back to requirements via IDs. Include target file paths. -->

<!-- Mark parallelizable tasks with [P]. Mark tasks requiring sequential execution with [S]. -->

<!-- Example:
1. [S] Create the burn tuning — `src/data/burn.json` (R1)
2. [S] Create `burnTrucks` + tests — `src/sim/combat/burn.ts` (R1, R2)
3. [S] Call `burnTrucks` in the step — `src/sim/sim.ts` (R1)
4. [P] Create `smokePass` — `src/render/passes/smoke-pass.ts` (R3)
5. [P] Show the fire state in the HUD — `src/ui/Hud.tsx` (R3)
-->

## 2. Error & Edge Cases

<!-- OPTIONAL but recommended. Use GIVEN/WHEN/THEN format for precision. Cover failure modes, boundary conditions, and concurrent scenarios. If you skip this section, expect the agent to guess — and guess wrong. -->

<!-- Example:
- GIVEN a truck on fire, WHEN it gets a repair powerup that increases the HP above the limit, THEN the fire stops.
- GIVEN two trucks on fire, WHEN both reach 0 HP in the same tick, THEN the truck with the lower entity id is eliminated first.
-->

## 3. Acceptance Criteria

<!-- OPTIONAL. High-level "done" checklist. Useful for review gates. If your requirements (requirements.md, section 2) are precise enough, this section may be redundant — skip it. -->

## 4. Open Questions

<!-- OPTIONAL. Unresolved decisions that need human input before implementation can proceed. Each question should block a specific task from section 1. Remove questions as they're resolved and update the relevant sections. -->

<!-- Example:
- [ ] Q1: Who gets the KO when a truck burns out? (blocks task 2)
-->

## 5. References

<!-- OPTIONAL. Links to related specs, architecture docs, design mockups, API documentation, or external resources. Keep it to things the agent should read before implementation. -->

<!-- REQUIRED if design.md lists building blocks. Add these lines verbatim: -->
<!-- Before implementing each building block, read `.agents/skills/building-blocks/rules/{type}.md` for its type. -->
<!-- Before implementing a block that has a contract in `contracts/`, read that contract in addition to its rule file. -->
