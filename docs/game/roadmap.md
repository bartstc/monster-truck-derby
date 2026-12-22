# Roadmap

**Current phase: 7.** Phases 0, 2, 3, 4, 5 and 6 are complete. Phase 1 has open checks of the dev.

Each phase ends with a build that you can play, and with screenshots or a short recording for the dev. The phases are in
order, because each phase needs the one before it. A spec for a phase is optional
([spec-driven-development.md](../spec-driven-development.md)).

## Phase 0 — Repository

The template code is removed. The layers, the lint rules and the docs exist.

- [x] `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` pass.
- [x] An empty canvas renders.
- [x] An import of `three` in `src/sim/` fails lint.

## Phase 1 — One truck

The Rapier truck with 4 wheels, keyboard commands, the snapped camera with the sub-pixel offset, `RenderPixelatedPass`
at 480×270, a detailed truck ([truck-look.md](./truck-look.md)), tire tracks, a placeholder engine sound, the `seed` URL parameter, the debug tools, and the golden hash in
Node. The spec is in [`specs/005-one-truck/`](../../specs/005-one-truck/requirements.md).

The phase has three milestones: drive, look, and the rest. The dev plays each one before the next one starts.

This phase also creates `src/sim/math/det.ts`, when the steering first needs it.

- [x] The truck drives, drifts with the handbrake and bounces on a ramp.
- [ ] A recording of 10 s shows no shimmer on static geometry, at a stable 60 fps.
- [ ] The tracks fade.
- [ ] The dev accepts the truck look with the checklist in [truck-look.md](./truck-look.md).
- [x] The golden hash test passes in Node.
- [x] The dev decided that the game has no jump (D024).

## Phase 2 — Look

Our own scene pass with palette outlines, toon materials, the complete palette with a lookup texture and dither, fog,
light shafts, rain, bloom, silhouettes through walls, props from our own code (D040),
and the weathers sunny and rain (D043).

- [x] Next to the reference image, a screenshot of the weather rain shows night, neon, fog and glow.
- [x] A test of the pixels finds only palette colors.
- [x] A hidden truck shows a silhouette.

## Phase 3 — Combat

Damage, crush, HP, parts, smoke and fire, elimination, sparks, debris, hitstop, shake, zoom, crash sounds
and the sound of a landing ([audio.md](./audio.md#landing)).

Milestones: 1 Hits, 2 Parts and effects, 3 Impact. The dev plays each milestone before the next one starts.

- [x] The damage and crush tests pass.
- [x] A landing from a ramp on a static target is a crush in 90% of 20 scripted attempts or more.
- [x] An eliminated truck explodes, then burns and smokes (D046).
- [x] Panels fly off at 50% HP, 25% HP and at the elimination, as a visual effect only (D044).
- [x] Smoke at 50% HP, black smoke at 25%, and fire at 10% (without damage since D051). Sparks at each hit.
- [x] A landing after a ramp has a heavy sound, and a higher fall is louder.
- [x] A large hit of the player has a picture stop, a camera shake and a zoom. Each hit has a crash sound.

## Phase 4 — Bots and match

Bots, difficulty, countdown, Last Truck Standing, HUD, results and powerups. The HUD includes a speedometer, a nitro bar
and a small round map ([game-design.md](./game-design.md#hud)).

- [x] 1 player and 5 Normal bots finish in 2–4 minutes on average, in 10 matches. The dev tested it.
- [x] Bots get free within 3 s.
- [x] 8 bots have a winner in 95% of the seeds or more. Since D063 the test needs 85% on 40 seeds (35 of 40). The goal of 95% is a later improvement of the bots.

## Phase 5 — Characters

Truck types with their own tuning, look and power: the ability key, status effects such as stun, the choice of a truck in
the menu, and bots that use the powers. Refer to [characters.md](./characters.md). The order is Thunder, Junkburner,
then Frost. Phase 6 comes after this phase, so that
its replay and serialization tests also cover the powers.

- [x] Two characters with different powers work in a match against bots. The dev played it.
- [x] A new character with an existing power needs only data and a model. The registry and the menu stats read `src/data/trucks/*.json`, and `match.json` has the name and text (`new-character.test.ts`).
- [x] No character wins more than 60% of the matches between bots of equal difficulty. `balance.test.ts`: 48 matches, 5 types. A set of 300 matches on 2026-12-22 gave Mammoth the most wins, 81 of 282 decided (29%).
- [x] The dev chose the ideas 1–5 of "Truck Detail Ideas" in [characters.md](./characters.md): idea 4 is built on Mammoth. The dev keeps the other ideas for the next trucks.

## Phase 6 — Determinism

Audit of the math and the randomness, binary serialization, replay, the golden hash in Chromium and Firefox, and a
restore with vehicle controllers.

- [x] A replay of a match of 2 minutes has the same winner and the same final hash. `replay.test.ts`: seed 4 (2 minutes, no winner) and seed 2 (a winner).
- [x] The hash is the same in all browsers. `e2e/determinism.spec.ts`: the golden hash and a match of 8 bots, in Chromium and Firefox.
- [x] A restore with vehicle controllers continues with the same hash (`sim.test.ts`).

Do not wait for this phase to follow the rules in [multiplayer.md](./multiplayer.md). This phase proves them.

## Phase 7 — Audio and polish

A new engine sound from recorded loops, tire squeal, the sound of the nitro, announcer, music, settings (volume, keys), arena details and performance.

- [ ] The performance budget in [architecture.md](../architecture.md) is met.
- [ ] The dev says that the engine sounds like a large and dangerous monster truck.
- [ ] A playtest says that the game is heavy and fun.
- [ ] Scoring strikes. Each strike shows stars, not numbers. A small strike gives 1 star, a medium strike 2 stars and a strong strike 3 stars. A wreck (KO) gives 4 stars.
  - [ ] Flip
  - [ ] Double flip
  - [ ] Wrecked (KO)
  - [ ] Power hit
  - [ ] Slam
  - [ ] Blast out

## Phase 8 — Online (future)

A Colyseus room that runs `sim/` in Node, prediction of the own truck, interpolation of other trucks, and a lobby.

- [ ] 4 players with a simulated latency of 100 ms see no correction larger than 0.5 m in normal driving.

## Ideas for Later

These ideas have no phase yet.

- **Look, from two style notes of the dev.** The violet outlines, the cyan and magenta light, the wet floor and the cloud
  shadows exist now (D026). Not useful for us: sprites that face the camera, because a truck needs all directions, and
  depth of field, because it blurs the pixels.

- **Gravity arena.** A map similar to the game "Atomic Heart: The Cube", where the match plays with gravity and with the
  ground. For example, the direction of gravity changes, or parts of the floor move and turn. Make our own design, and
  do not copy assets. It needs a design first, because the assists, the self-right and the camera assume that up is +Y.

- **Game feel, from a talk with the dev (2026-12-21).** The dev chose no guns: the core is the ram, and the powers change
  the ram. Hitstop, shake, sparks and debris exist (Phase 3). Ideas to make the ram feel stronger:
  - Play one match with the powers off. If the ram alone is not fun, do the items below before more powers.
  - A hit to the side or the rear gives more damage than a front hit, so that the angle of approach is important.
  - Effects that scale with the hit: a small hit feels small, a full-speed hit to the side feels huge.
  - Dents in the body at the point of the hit.
  - A flash or a number at each hit, and a "WRECKED!" text with a short slow motion at the elimination.
  - Arena hazards that push trucks together: spike walls, a fire pit, a crusher, or a floor that becomes smaller.
  - Short matches (2–3 minutes) and a fast restart.
