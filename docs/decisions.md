# Decisions

Each entry is one decision with its reason. Read the titles before you propose an alternative. If a decision blocks you,
tell the dev. Do not go around it.

**To add an entry:** use the next number and put it at the end. Do not change the meaning of an old entry. If a new
decision replaces it, change its status to `Replaced by D<NNN>`.

```md
## D<NNN> — <the decision in one sentence>

<YYYY-MM-DD> · Accepted | Proposed | Replaced by D<NNN>

**Why:** <the reason>
**Rejected:** <the options, each with its reason>
**Look at it again when:** <the condition, if there is one>
```

`Proposed` means that an agent selected it and the dev did not confirm it yet.

---

## D001 — The game is real 3D at a low resolution

2026-12-20 · Accepted

**Why:** Trucks flip, roll and lose parts, with dynamic light and fog.
**Rejected:** Sprite stacking supports only yaw well. Pre-rendered sprites need too many angles and states. Refer to
[rendering.md](./game/rendering.md).

## D002 — Vanilla Three.js, without react-three-fiber

2026-12-20 · Accepted

**Why:** The game needs many render passes, a sim that runs in Node, and one explicit loop.
**Rejected:** react-three-fiber adds a layer that we would go around.

## D003 — Rapier for physics, with an exact version

2026-12-20 · Accepted

**Why:** Its WASM build is documented as deterministic across platforms, and it can serialize the world. Determinism
applies only to the same version.
**Rejected:** cannon-es.

## D004 — The sim is deterministic from the first day

2026-12-20 · Accepted

**Why:** It gives tests without a browser, replays and a path to online play. It is very difficult to add later.
**Rejected:** To add it with multiplayer. Refer to [multiplayer.md](./game/multiplayer.md).

## D005 — No XState

2026-12-20 · Accepted

**Why:** The states of rounds and bots are part of the sim state. They must be serializable and deterministic, without
allocation in each tick. The UI has few screens, so an enum in Zustand is sufficient.
**Rejected:** XState for the models and the engine.

## D006 — No router, server state library, component library or i18n

2026-12-20 · Accepted

**Why:** The game has no server and no URLs for its screens. The UI is a small number of screens in a pixel style.
**Rejected:** The libraries of the template (React Router, React Query, Chakra UI, i18next).
**Look at it again when:** Phase 8 adds a lobby, or the dev wants more than one language.

## D007 — Visual tests cover only static screens, with Playwright

2026-12-20 · Accepted

**Why:** The dev wants to keep visual tests. Frames of a match are different in each run, so they cannot have a baseline.
**Rejected:** Storybook, because the UI is too small for it. Screenshots of a match, because they are not stable.

## D008 — Checks run only when the dev asks

2026-12-20 · Accepted

**Why:** This is the workflow rule of this repository.
**Rejected:** The rule of the original research that each task ends with green checks.

## D009 — `InputCommand` has a `flip` field

2026-12-20 · Accepted

**Why:** The flip key (R) and the bots need a command to turn the truck over.
**Rejected:** Only the automatic self-right, because a player wants control and the bots use the flip in Phase 4.

## D010 — Until the palette pass, light and edges can make colors that are not in the palette

2026-12-20 · Accepted

**Why:** Materials use palette colors, but light, shadow and `RenderPixelatedPass` change them. The dev must see shapes
in Phase 1.
**Rejected:** Unlit materials without edges. The colors are exact, but the shapes are difficult to read.
**Look at it again when:** Phase 2 adds the palette pass. The exception ends then.

## D011 — A throttle opposite to the movement brakes, and then reverses

2026-12-20 · Accepted

**Why:** One key is sufficient to brake and reverse. The rule is in the sim, so bots and players have the same behavior.
**Rejected:** A reverse force at all times, because it stops a heavy truck slowly.

## D012 — Truck types are data, and powers are rules in the sim

2026-12-20 · Accepted

**Why:** The dev wants characters with powers. Separate tuning for each truck and separate collision groups cost almost
nothing now.
**Rejected:** An ability system in Phase 1. Its correct shape is not known before damage and two real powers exist.
Refer to
[characters.md](./game/characters.md).
**Look at it again when:** Phase 5 starts.

## D013 — Characters are Phase 5, before the determinism phase

2026-12-20 · Proposed

**Why:** Characters need damage and bots. The replay and serialization tests then cover the powers too.
**Rejected:** To add them after the determinism phase, because its proofs would be old.

## D014 — The golden hash runs only in Node until Phase 6

2026-12-20 · Accepted

**Why:** The test finds changes of the sim in Node. A browser test needs a special page.
**Rejected:** Chromium and Firefox in Phase 1. The scripted match must not use functions of Node, so that a browser can
run it later.
**Look at it again when:** The sim uses a new type of math, or Phase 6 starts.

## D015 — Each wheel that touches the ground leaves a track

2026-12-20 · Accepted

**Why:** The tracks then show the path and the jumps.
**Rejected:** Tracks only from wheels that slide.
**Look at it again when:** The dev sees the tracks in Phase 1.

## D016 — The boost is in Phase 1, without a HUD

2026-12-20 · Accepted

**Why:** It is a part of the feel. The tuning panel shows its meter until the HUD exists.
**Rejected:** To wait for the HUD in Phase 4.
