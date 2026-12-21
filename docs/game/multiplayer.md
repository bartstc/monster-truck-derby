# Multiplayer Readiness

The first version is single-player. But the sim must be ready for online play, because determinism is very difficult to
add later. This document gives the contract and the reasons. The short rules are in `.claude/rules/simulation.md`.

## Determinism Contract

The same seed and the same commands give the same match, on each machine and in each browser. Rapier guarantees its
part only when the bodies, colliders and joints are added and removed in the same order, and when all input values are
the same.

1. **Math.** ECMAScript does not define the exact result of `Math.sin`, `Math.cos`, `Math.atan2` and `Math.pow`. Browsers
   can differ in the last bit, and physics makes this difference larger. The sim uses `src/sim/math/det.ts`.
   `Math.sqrt` is exact. Rendering can use `Math` freely.
2. **Randomness.** One seeded generator (mulberry32), with its state in the sim state.
3. **Order.** Iterate in ascending `EntityId`. Never rely on the order of a `Map` or `Set` that can differ between
   machines.
4. **Commands.** Quantize throttle and steer to int8 **before** the sim uses them, also in single-player. Then a client
   and a server see the same values.
5. **Changes to the world** occur only at a tick boundary, in a fixed order.
6. **Version.** The Rapier version is exact.

Lint checks rules 1 and 2 partially. The golden hash test checks the total: 600 ticks with scripted commands, and then
the MD5 of `world.takeSnapshot()`. It runs in Node from Phase 1, and also in Chromium and Firefox from Phase 6 (D063). A second hash covers a match of 8 bots with all powers.

## Serialization

- `World.restoreSnapshot(bytes)` is static and returns a new world. The vehicle controllers are not a part of it. A
  restore builds them again from the tuning. A test shows that the world then stays identical, because the first
  suspension length comes from the new raycast. Only the wheel rotation restarts at 0 (D063).
- The game state (HP, parts, timers, bot memory, generator) is serialized separately, as a compact binary format with a
  version. Not as JSON.
- A snapshot for the renderer has the tick and, for each entity, the id, the position, the rotation and flags.

## What We Build Now

- The `InputCommand` queue, and `sim.step(commands)` without other inputs.
- `serializeGameState()` and `deserializeGameState()` (`src/sim/serialize/`), and `Sim.save()` with `Sim.create(options, saved)`.
- The golden hash test.
- A replay (`src/sim/replay/`): it records the seed and the commands, and then plays them again. This is the cheapest proof of determinism,
  and it also reproduces bugs.

## What We Build Later

1. **Server authority.** The server runs the same `sim/` in Node at 60 Hz. A client predicts only its own truck and
   corrects it from the server snapshots. Other trucks render 100 ms in the past.
2. **Transport.** Start with Colyseus over WebSocket. It has rooms, a lobby and reconnection. Keep it behind an interface
   in `src/net/`. If lost packets cause delays, geckos.io (UDP through WebRTC) can replace it.
3. **Rollback** is possible for 2–4 players. First measure the cost of a snapshot. Do not plan v1 around it.

Do not add `src/net/`, a server or a network dependency before Phase 8.
