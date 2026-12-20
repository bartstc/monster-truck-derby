# Game Design

## Goals for v1

- One arena, a small number of truck types ([characters.md](./characters.md)), keyboard only, the player against 3–7
  bots. The last truck wins.
- The game feels heavy and bouncy, not realistic.
- It looks like pixel art in motion, without shimmer.

## Core Loop

Menu → truck color, number of bots, difficulty → countdown 3-2-1 → derby → elimination camera at each KO → the last
truck → results (KOs, crushes, damage) → rematch.

## Modes

The modes are data in `src/data/modes/`.

- **v1:** Last Truck Standing.
- **v1.1:** Timed Points (3 minutes: +10 for each 100 damage, +50 for a KO, +30 for a crush, −25 for self-elimination),
  and Rounds (best of 3).

## Numbers

The intent: a good head-on ram does approximately 15% damage, and a perfect crush does approximately 35%. A truck
survives 4–7 large hits. The physics values are in [physics.md](./physics.md).

| Value                 | Start value                                                                                                                                                                                                      |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Truck HP              | 1000                                                                                                                                                                                                             |
| Base damage           | 4                                                                                                                                                                                                                |
| Crush multiplier      | 3                                                                                                                                                                                                                |
| Minimum closing speed | 3 m/s                                                                                                                                                                                                            |
| Self-damage           | 25% × (1 − angle)                                                                                                                                                                                                |
| Wall hit              | 0.15 × the damage formula, above 12 m/s                                                                                                                                                                          |
| Low HP                | Smoke at 50%, black smoke at 25%, fire at 10% (−5 HP/s)                                                                                                                                                          |
| Powerups              | Boost refill, Repair (+250 HP), Shield (50% less damage, 5 s)                                                                                                                                                    |
| Powerup spawn         | 12 s after a pickup, at 4 pads, with a random type                                                                                                                                                               |
| Powerup look          | A pixel icon on each pad: a bolt, a cross, a shield. The icon rises from the truck at a pickup. A ring around a truck with a shield blinks in the last second. A bot with a shield has the icon above its HP bar |
| Match length          | 2–4 minutes with 6 trucks                                                                                                                                                                                        |

## Controls

| Action                   | Keys                |
| ------------------------ | ------------------- |
| Throttle                 | W or ↑              |
| Brake, reverse           | S or ↓              |
| Steer                    | A, D or ←, →        |
| Brake (slides in a turn) | Space               |
| Boost                    | Shift               |
| Flip                     | R (cooldown of 3 s) |
| Pause                    | Esc                 |

Use `KeyboardEvent.code`, so that the keys do not depend on the language of the keyboard. The bindings are data.

## Camera in a Match

- The camera follows a point between the player (70%) and the current threat or target (30%). The view becomes larger to
  show both, up to a maximum, and stays in the arena.
- **Large hit** (120 damage or more with the player, or a crush): zoom in 12% in 0.08 s and back in 0.4 s, shake of 2–4
  art pixels in 0.3 s, and hitstop of 50–90 ms.
- **Elimination:** slow motion of 1.2 s to the wreck.

Hitstop and slow motion are only presentation. The sim never pauses for them.

## HUD

The HUD uses a pixel font on the 480×270 grid.

| Position      | Content                                                                                                                           |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Top left      | HP bar with 20 segments without gaps, icons of the parts that change to red or gray. Then the nitro bar and the KOs of the player |
| Above a truck | Name and small HP bar, within 40 m. Not for the player                                                                            |
| In the world  | Damage numbers that move up 12 art pixels in 0.6 s. "CRUSH!" uses a large font                                                    |
| Bottom left   | Round map with the arena and the trucks, then the speedometer (dial)                                                              |
| Edges         | Arrows to threats that are not on the screen                                                                                      |

**Nitro bar** (Phase 4, done). The player cannot use the nitro all the time. The bar empties in 3 s of use, and
fills again in 10 s without use. The values are `boost.durationSeconds` and `boost.fillSeconds` of each truck. The sim
already has this meter (`boostMeter`), so the HUD only shows it. An empty bar must be easy to see.

**Speedometer and map** (Phase 4, done). The dial goes to the top speed with nitro, and shows km/h. The map shows the complete arena, with the same 45° turn as the camera. The player is acid green and blinks, and a wreck is gray. Both have a retro style: a bezel with ticks, a radar sweep on the map, and a red zone and a km/h display on the dial. The dial (112 px) is smaller than the map (144 px). The speedometer is a dial with the speed of the truck, next to the nitro
bar. The map is small and round, and it shows the arena and the other trucks around the player.

The HUD is on the canvas, not on the window: it has the position and the size of the canvas. React draws the fixed elements. The renderer draws the elements that follow a truck, because they move in each frame.

## Feedback

Sparks in proportion to the impulse, debris, dust rings at a landing, suspension squash, headlights that flicker at low
HP, the announcer, a crowd that cheers at a crush, and slow motion at the last KO.
