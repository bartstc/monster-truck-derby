# Game Design

## Goals for v1

- One arena, a small number of truck types ([characters.md](./characters.md)), keyboard, gamepad or touch, the player against 3–7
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

| Value                 | Start value                                                                                                                                                                                                                                                     |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Truck HP              | 1000                                                                                                                                                                                                                                                            |
| Base damage           | 4                                                                                                                                                                                                                                                               |
| Crush multiplier      | 3                                                                                                                                                                                                                                                               |
| Minimum closing speed | 3 m/s                                                                                                                                                                                                                                                           |
| Self-damage           | 25% × (1 − angle)                                                                                                                                                                                                                                               |
| Wall hit              | 0.15 × the damage formula, above 12 m/s                                                                                                                                                                                                                         |
| Low HP                | Smoke at 50%, black smoke at 25%, fire at 10% (−5 HP/s)                                                                                                                                                                                                         |
| Fire pit              | 8% HP per second inside, then 4% per second for 2 s (D101)                                                                                                                                                                                                      |
| Spike wall            | 2.5% HP for each m/s above 4 m/s, 20% at most (D101)                                                                                                                                                                                                            |
| Explosive barrel      | 20% HP within 3 m, 0% at 7 m, 35% at most for one chain (D103)                                                                                                                                                                                                  |
| Mover                 | A push of 11 to 16 m/s. Wrecking ball 6% HP, shuttle bus 4%, sweeper 2%, bumper 0% per contact (D105)                                                                                                                                                           |
| Powerups              | Speed (+25% top speed and engine force, 8 s), Repair (+250 HP, not at full HP), Shield (50% less damage, 8 s)                                                                                                                                                   |
| Powerup spawn         | 4 fixed places in each arena: 2 repairs, 1 shield, 1 speed. Most are in the air at ramps, the others are on the floor near traps. Each returns after 12 s (D116)                                                                                                |
| Powerup look          | A pixel icon on each pad: a bolt, a cross, a shield. The icon rises from the truck at a pickup. A truck with a shield has a violet ring, and a truck with the speed has a cyan ring. A ring blinks in the last second. A bot also has the icon above its HP bar |
| Match length          | 2–4 minutes with 6 trucks                                                                                                                                                                                                                                       |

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
| Switch the watched truck | A, D or ←, →        |

**Pause.** Esc opens and closes the pause menu: Resume, Restart, the volume of the effects, and Quit to garage. The match
also pauses when the window loses the focus or the tab is hidden. It does not continue by itself. The sim makes no steps in a
pause (D097).

**Gamepad (D108).** The buttons have the Xbox names. They are in `src/data/gamepad.json`.

| Action                   | Gamepad                    |
| ------------------------ | -------------------------- |
| Throttle                 | RT                         |
| Brake, reverse           | LT                         |
| Steer                    | Left stick                 |
| Brake (slides in a turn) | B                          |
| Boost                    | A                          |
| Power                    | X                          |
| Flip                     | Y                          |
| Pause, end of the test   | Start                      |
| Switch the watched truck | Left stick                 |
| Menus                    | D-pad, A selects, B closes |

**Touch (D110, D111).** The controls show in a match and in the garage test when the main input of the device is a finger. The game
runs only in landscape. In portrait, a message covers the page and the match pauses.

| Action                   | Touch                                                                      |
| ------------------------ | -------------------------------------------------------------------------- |
| Throttle                 | Green pedal                                                                |
| Brake, reverse           | Red pedal                                                                  |
| Steer                    | Two arrows at the bottom left. A touch farther from the middle steers more |
| Boost                    | Nitro button above the gas pedal, also holds the throttle                  |
| Power                    | Power button above the steer arrows                                        |
| Flip                     | Flip button, shows only when the truck lies                                |
| Pause, end of the test   | Button at the top right                                                    |
| Switch the watched truck | The two arrows                                                             |
| Turn the garage truck    | Two fingers                                                                |

Use `KeyboardEvent.code`, so that the keys do not depend on the language of the keyboard. The bindings are data.

## Camera in a Match

- The camera follows a point between the player (70%) and the current threat or target (30%). The view becomes larger to
  show both, up to a maximum, and stays in the arena.
- **Large hit** (120 damage or more with the player, or a crush): zoom in 12% in 0.08 s and back in 0.4 s, shake of 2–4
  art pixels in 0.3 s, and hitstop of 50–90 ms.
- **Strike** (see "Strikes"): a shake of 2, 4 or 7 art pixels and a hitstop of 0, 2 or 4 frames for 1, 2 or 3 stars. When a
  strike is also a large hit, the larger shake and the longer hitstop win.
- **Elimination:** slow motion of 1.2 s to the wreck.
- **After the player loses:** the camera stays on the wreck for 1.5 s (`spectateDelaySeconds` in `match.json`). Then it cuts to
  the attacker, or to the next living truck. The steer keys switch between the living trucks. If the watched truck is
  destroyed, the same rule applies (D107).

Hitstop and slow motion are only presentation. The sim never pauses for them.

## HUD

The HUD uses a pixel font on the 480×270 grid.

| Position         | Content                                                                                                                                                                                                                          |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bottom right     | The texts of the shield, the speed and the power, with the seconds that remain for the first two. Below them the thick HP bar with 20 steps, and next to it the thin nitro and power bars, with icons. At the top right on touch |
| Above a truck    | Name and small HP bar, within 40 m. Not for the watched truck                                                                                                                                                                    |
| In the world     | Damage numbers that move up 12 art pixels in 0.6 s. "CRUSH!" uses a large font                                                                                                                                                   |
| Bottom left      | Round map with the arena, the traps (orange) and the trucks, then the speedometer (dial)                                                                                                                                         |
| Top              | After the player loses: the name of the watched truck and the keys. The bars, the dial and the map show that truck                                                                                                               |
| Around the truck | Arrows to the 3 nearest trucks that are not on the screen, in the colors of these trucks (D112, D114)                                                                                                                            |

**Nitro bar** (Phase 4, done). The player cannot use the nitro all the time. The bar empties in 3 s of use, and
fills again in 10 s without use. The values are `boost.durationSeconds` and `boost.fillSeconds` of each truck. The sim
already has this meter (`boostMeter`), so the HUD only shows it. An empty bar must be easy to see.

**Speedometer and map** (Phase 4, done). The dial goes to the top speed with nitro, and shows km/h. The map shows the complete arena, with the same 45° turn as the camera. Each truck is an arrow in the color of its type (`marker` in `match.json`), and it points where the nose of the truck points. The watched truck has a white outline that blinks, and a wreck is gray (D114). Both have a retro style: a bezel with ticks, a radar sweep on the map, and a red zone and a km/h display on the dial. The dial (112 px) is smaller than the map (144 px). The speedometer is a dial with the speed of the truck, next to the nitro
bar. The map is small and round, and it shows the arena and the other trucks around the player.

**Power text.** "POWER READY" pulses until the player starts the power (D114).

The HUD is on the canvas, not on the window: it has the position and the size of the canvas. React draws the fixed elements. The renderer draws the elements that follow a truck, because they move in each frame.

## Strikes

A strike names what the player did to another truck, and gives 1 to 3 stars. A graffiti callout shows it on the scene. The
strikes change nothing in the match, and the strikes of bots do not show (D095).

The strikes, from the strongest to the weakest:

| Strike       | Condition                                                                         | Stars        |
| ------------ | --------------------------------------------------------------------------------- | ------------ |
| Double Wreck | A second KO within 4 s                                                            | 3, and crown |
| Wrecked!     | A KO                                                                              | 3, and crown |
| Double Flip  | The target turns 720° in the air after a strike                                   | 3            |
| Crushed      | The player lands on the target                                                    | 2–3          |
| Domino       | The target flies into a third truck                                               | 2–3          |
| Flip         | The target turns over one time (330°, so a landing on the wheels counts)          | 2–3          |
| Splat        | The target flies into a wall or an obstacle                                       | 2–3          |
| Power Hit    | A hit with the power of the player                                                | 2–3          |
| Air Mail     | No wheel of the player touches the ground                                         | 1–3          |
| T-Bone       | The nose of the player hits the side of the target, within 25° of the right angle | 1–3          |
| Head-On      | Nose to nose, and both trucks drive at 8 m/s or faster                            | 1–3          |
| Slam         | Each other hit                                                                    | 1–3          |

- **Stars:** the hit takes 4%, 10% or 20% of the maximum HP of the target for 1, 2 or 3 stars. The table limits the result.
  A weaker hit is no strike, except for a KO.
- **Late results:** a flip, a wall or a third truck counts for 75 ticks after a strike, and paints over the first callout. For
  a wall or a third truck, the target must move at 6 m/s or faster.
- **Limits:** the same target gives a new contact strike after 60 ticks. A weaker strike never covers a stronger callout.

The values are in `src/data/strikes.json`.

## Feedback

Sparks in proportion to the impulse, debris, dust rings at a landing, suspension squash, headlights that flicker at low
HP, the announcer, a crowd that cheers at a crush, and slow motion at the last KO.
