# Bot AI

A bot is a function: `(read-only view of the sim, memory, generator) → InputCommand`. It runs in `src/sim/ai/`, at the
tick rate or every third tick. It never calls the physics API. Thus, a bot has the same limits as a player, and a server
can run the same bots.

## States

`selectTarget → charge → ram → recover → selectTarget`, with `evade`, `pickup` and `unstick` from other states.

1. **Select a target** every 0.5 s. Give each enemy a score:
   `w1·(1/dist) + w2·(1 − hp%) + w3·attacksMe + w4·isHuman·bias − w5·pathBlocked`.
   Keep the current target unless a new score is more than 25% better. Without this rule, the bot changes its mind too often.
2. **Charge.** Aim at the position where the target will be: `pos + vel · tLead`. `tLead` is `dist / max(speed, 8)`,
   1.2 s at most. Boost when the angle is less than 10° and the distance is less than 25 m.
3. **Ram.** Within 6 m, the bot commits. It changes its steer by 0.2 at most for each tick, without handbrake.
4. **Recover.** After an impact, reverse for 0.6 s with opposite steer. Then select a target again.
5. **Avoid walls.** Three rays (forward and ±30°, length `4 + speed · 0.4`) against the static arena only. When a wall
   is between the bot and its target, use the waypoints of the arena.
6. **Unstick.** When the speed is less than 1 m/s for 1.5 s with throttle, or when the truck is upside down, reverse for
   1 s. If this does not help, use the flip command.
7. **Launch lanes.** The arena data lists ramps with an entry, an exit and a landing zone. When a target is in a landing
   zone, an aggressive bot can jump on it.

The memory and the timers are part of the serialized sim state. Angles use `src/sim/math/det.ts`.

## Implementation

`Bots` in `src/sim/ai/bots.ts` drives all bots (D049). `game/` calls `bots.think(sim.curr, sim.events)` before each
`sim.step()`. Online, `think` runs directly after each step, so that a rollback needs no old events (D122).
`setHuman` changes a truck between player and bot at any tick. `save()` and `restore()` keep the full memory of the bots.
The current code differs from the plan above:

- The wall probes test points against the walls, the blocks and the crusher of the arena data. They do not use ray casts.
  Blocks below 0.3 m do not count. A block below the bot itself does not count, so that it can leave a deck.
- The fire pits are zones that the bots avoid, like the crusher (D101). A bot also brakes when a pit is directly ahead
  (`pitBrake`), and drives around the explosive barrels (`barrelClearance`).
- **Push into a trap (D103):** a bot prefers a target that has a trap 5 to 15 m behind it, in line with the bot (`trapPush`).
  `trapPushChance` sets how often. Only one bot at a time does this against the player.
- The bots ignore the movers and the debris (D105).
- A `hit` event of the bot starts **recover**.
- **Stall:** a bot within ram distance below 1 m/s for 0.5 s also starts **recover**. Without this rule, bots pin a
  truck in a corner, and nobody gets free.
- **Reverse turn:** when the target is behind and a wall is ahead, the bot turns in reverse. A forward turn in a
  corner climbs the wall, and the bot never gets out.
- **Circle:** a bot within ram distance that does not point at its target (cosine below `ram.minCos`, 0.5) for 0.5 s
  also starts **recover**. Without this rule, the last two bots can circle each other until the end of the match.
- **Unstick** reverses for 1 s. The second try in a row also sends `flip`.
- **Pickup:** in **charge**, a bot drives to the nearest full pad on the floor within 20 m that has a powerup that it needs. It
  needs the speed always, and a repair below 30% HP. It takes a powerup in the air only by chance (D116).
- **Styles (D102):** `styles` in `ai.json` gives a truck type its own rules. A type without a style uses the common rules.
  - **Bully** starts Plow only on a target within 18 m, almost straight ahead, with no wall or obstacle in between.
  - **Hornet** uses Sting to escape: an enemy comes fast from the side or the rear, and 18 m in front are free. Farther than
    14 m, it also aims 6 m beside a moving target, to hit its side. For an attack, Sting uses the common power rule.
  - **Demolisher and Gladiator** do not reverse after a hit while the power is active. They stay near the target (`stayClose`).
- **Hidden Spikes** has its own rule: a truck is within 7 m (the radius of the push), from any side, and comes nearer with 3 m/s or more (`guard` in
  `ai.json`, D088).
- **Wrecking Ball** has its own rule: a truck is within 6 m, from any side, and comes nearer (`swing` in `ai.json`, D092).
- **Blades** has its own rule: a target is in front and within 12 m. While the power is on, the bot aims 4.2 m beside the target and
  drives past it (`pass` in `ai.json`, D094).
- Not done yet: waypoints, launch lanes and `evade`.

## Difficulty

The values are in `src/data/ai.json`.

| Value                  | Easy | Normal    | Hard    |
| ---------------------- | ---- | --------- | ------- |
| Reaction delay (ticks) | 18   | 9         | 4       |
| Steer noise (±)        | 0.25 | 0.12      | 0.04    |
| Lead prediction        | off  | 0.6       | 1.0     |
| Boost usage            | rare | normal    | optimal |
| Bias to the human      | 0.6  | 1.0       | 1.2     |
| Launch lanes           | no   | sometimes | yes     |
| Push into a trap       | 0    | 0.4       | 0.9     |

The reaction delay is a ring buffer of observations. The bot reacts to the world as it was N ticks ago, and this feels
human. On Easy and Normal, 2 bots at most can target the player at the same time.

## Proof

These are `sim-test` blocks, without a browser:

- A bot hits a static target within 10 s, for 10 seeds.
- A bot is never stuck for more than 5 s in the arena.
- 8 bots have a winner in 3 minutes, in 95% of the seeds or more.
