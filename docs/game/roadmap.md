# Roadmap

**Current phase: 7.** Phases 0, 2, 3, 4, 5 and 6 are complete. Phase 1 has open checks of the dev.

Each phase ends with a build that you can play, and with screenshots or a short recording for the dev. The phases are in
order, because each phase needs the one before it. A spec for a phase is optional
([spec-driven-development.md](../spec-driven-development.md)).

## Completed Phases

The details are in [decisions.md](../decisions.md) and in the files of `docs/game/`.

- **Phase 0 — Repository:** the layers, the lint rules and the docs.
- **Phase 1 — One truck:** the physics, the camera and the golden hash. The open checks are below.
- **Phase 2 — Look:** the scene pass, the palette, the weather and the props.
- **Phase 3 — Combat:** damage, crush, parts, effects and crash sounds.
- **Phase 4 — Bots and match:** bots, HUD, results and powerups.
- **Phase 5 — Characters:** truck types with powers.
- **Phase 6 — Determinism:** serialization, replay and equal hashes in Chromium and Firefox.

### Open Checks of Phase 1

- [ ] A recording of 10 s shows no shimmer on static geometry, at a stable 60 fps.
- [ ] The tracks fade.
- [ ] The dev accepts the truck look with the checklist in [truck-look.md](./truck-look.md).

## Phase 7 — Audio and polish

The remaining work is an announcer, a setting for the keys, arena details and performance. The engine, tire and nitro sounds, the
music and the volume settings are built ([audio.md](./audio.md)).

- [ ] The performance budget in [architecture.md](../architecture.md) is met.
- [ ] The dev says that the engine sounds like a large and dangerous monster truck.
- [ ] A playtest says that the game is heavy and fun.
- [ ] The dev played the strikes and accepts their limits (D095, [game-design.md](./game-design.md#strikes)).

### Planned before Phase 8

The dev chose these items on 2026-12-23. Only a part of the arena traps is built. The other items need a design first.

- [ ] **Arena traps.** A spike wall, a fire pit and explosive barrels, so that a push is as important as the damage. The
      crusher of the Junkyard is the first trap (D073). The bots must avoid the traps, and the trap values are data. A trap is a
      part of the sim, so it can need a new `SimEvent` and new hashes. The dev must approve both.
      Done: the fire pits and the spike walls (D101), with their sounds and their marks on the minimap.
      Done: the explosive barrels (D103).
      Done: bots that avoid the barrels, and bots that push a truck into a trap (D103).
      Done: movers that push trucks, and much more debris in all arenas (D105).
      Open: the dev plays the three arenas.
- [ ] **Rewards for strikes.** A strike with 3 stars fills a part of the nitro or the power bar. Now the strikes change
      nothing in the match, and `src/game/` finds them only for the player (D095). A reward must move this rule into the sim.
      Open question: do the bots also get the reward?
- [ ] **Gamepad.** Analog steer and throttle, all actions on buttons, vibration at a hit and a landing, and menus that work
      without a mouse. `InputCommand` already has analog values. A browser without vibration support must still work.
- [ ] **Mobile.** Touch controls for steer, throttle, brake, nitro, power and flip, in landscape. The HUD and the menus must fit
      a small screen. The performance budget needs a check on a real phone.

## Phase 8 — Online (future)

A Colyseus room that runs `sim/` in Node, prediction of the own truck, interpolation of other trucks, and a lobby.

- [ ] 4 players with a simulated latency of 100 ms see no correction larger than 0.5 m in normal driving.

## Ideas for Later

These ideas have no phase yet.

- **Gravity arena.** A map similar to the game "Atomic Heart: The Cube", where the match plays with gravity and with the
  ground. For example, the direction of gravity changes, or parts of the floor move and turn. Make our own design, and
  do not copy assets. It needs a design first, because the assists, the self-right and the camera assume that up is +Y.

- **Game feel, from a talk with the dev (2026-12-21).** The dev chose no guns: the core is the ram, and the powers change
  the ram. Ideas to make the ram feel stronger:
  - Play one match with the powers off. If the ram alone is not fun, do the items below before more powers.
  - A hit to the rear gives more damage. A hit to the side already does (`sideBonus` in `combat.json`).
  - Dents in the body at the point of the hit.
  - A flash at each hit, and a short slow motion at the elimination.
  - A floor that becomes smaller, to push trucks together. The other arena traps are in Phase 7.
  - Shorter matches (2–3 minutes).
