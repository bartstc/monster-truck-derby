# Multiplayer

The game has private online rooms for 2 to 8 players (D119, D123). This document gives the determinism contract, the online
model and the reasons. The short rules are in `.claude/rules/simulation.md`.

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

- `Sim.save()` gives the full state as bytes: the Rapier world and the game state. `Sim.restore(bytes)` puts the sim back to
  it (D122). `Bots` has its own `save` and `restore`.
- The vehicle controllers are not a part of the Rapier snapshot. A restore builds them again from the tuning. A test shows
  that the match then stays identical.
- **All state that has an influence on the match must be in the save.** Without this, online matches become different.

## The Online Model

Each browser runs the full sim. A small server, the **relay**, owns the clock and the confirmed commands. It runs no
physics, and it never receives a position or a hit from a browser.

1. A browser sends its `InputCommand` (3 bytes) when it changes, and a heartbeat each second.
2. Each 33 ms, the relay confirms the next ticks. It sends one row for each tick: the command of each truck, and which trucks
   have a human. A command that comes late counts for the next open tick.
3. A browser does not wait. It predicts that the other players keep their last command, for 12 ticks at most.
4. When a prediction was wrong, the browser restores the last correct state and calculates the ticks again (rollback).
5. The bots run in each browser. They are deterministic, so they need no messages.

| Part                                              | File                                                |
| ------------------------------------------------- | --------------------------------------------------- |
| Rules of the lobby, the match and the connections | `src/net/relay-room.ts`, `src/net/relay-match.ts`   |
| Messages                                          | `src/net/protocol/`                                 |
| Connection of the browser                         | `src/net/room-client.ts`                            |
| Prediction and rollback                           | `src/net/rollback-session.ts`                       |
| Clock of the browser                              | `src/net/tick-clock.ts`                             |
| Connection to the game and the menu               | `src/game/online-room.ts`, `src/game/match-plan.ts` |
| Smooth correction of the picture                  | `src/render/pose-smoothing.ts`                      |
| Numbers                                           | `src/data/net.json`                                 |

**Results and effects.** The winner and the results use only confirmed ticks. A sound or an effect plays one time, also when a
rollback calculates its tick again.

**Lost connection.** The browser connects again with its token. The relay sends the confirmed commands that are missing, and
the browser calculates them quickly ("CATCHING UP"). A bot drives during this time. A bot also drives after 10 s without a
connection, after 20 s without a command, and while the tab is hidden.

**Different state.** Each 60 ticks, the browsers send a hash. The browser with a different hash calculates the match again from
tick 0. The second time, a bot takes its truck until the end, and the player sees a message.

## The Server

The rules are plain TypeScript, and each host is a small adapter:

- `server/relay/worker.ts` — Cloudflare, one Durable Object for each room (D120)
- `server/relay/node.ts` — Node with `ws`, for local play or any computer

**To change the host:** write an adapter with the four functions of `RoomHost`, and set `VITE_RELAY_URL` to its address. The
game does not change. Without `VITE_RELAY_URL`, a production build has no Online button.

**To play locally:** run `pnpm relay` and `pnpm dev`, and open two windows. `pnpm relay:cloudflare` runs the Cloudflare version on
this computer, without an account.

**To release:**

1. Create a free Cloudflare account. Add no payment card, and do not select Workers Paid.
2. Run `pnpm dlx wrangler@4 login --device --scopes account:read user:read workers_scripts:write`. The browser cannot
   reach the dev container, so `--device` is necessary. Then run `pnpm relay:deploy`, and `pnpm dlx wrangler@4 logout`.
3. Set the GitHub repository variable `VITE_RELAY_URL` to the address that the command shows. The current address is
   `https://monster-truck-derby-relay.monster-truck-derby.workers.dev`.
4. Deploy the Pages build again.

The room accepts only browsers with the same build. The build is the commit of the Pages deploy.
