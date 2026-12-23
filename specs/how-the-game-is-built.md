# How Monster Truck Derby Is Built

Report of 2026-12-23. The sources are the code, `docs/`, the decision log and the git history. A number such as D068 is
an entry in [the decision log](../docs/decisions.md). The test and balance numbers come from the docs. No test ran for
this report.

## Summary

- Monster Truck Derby is a browser game. The player and the bots drive monster trucks in one arena, and the last truck
  wins.
- The repository is from 2022, but the game started on 2026-12-20. Git shows the first commit of the game only three
  days before this report.
- The rules and the physics are in a simulation that has no graphics, no sound and no real clock. Thus the tests can run
  full matches between bots in Node, without a browser.
- A new truck with an existing power needs only data and a model. A new power touches about 30 files.
- Sound was the hardest part. The current engine is the fourth attempt, and the current crashes are the third.
  Choices by ear between many versions gave more progress than theory.

## 1. Origins

### Before the game

The repository started on 2022-11-16 as a general React and Vite template. Later it became an e-commerce demo with
products, carts and authentication. From 2025 it got instructions for AI agents, and then specs, pattern files and
checks for their work.

On 2026-12-20, commit `4a3680a` turned the template into the game repository. It removed the shop. It added the layer
folders, an empty 480×270 canvas, a fixed-step clock, a seeded random generator and the documents in `docs/`. The way of
work with AI agents stayed.

### The first plan

The plan was a research document, `specs/derby-prompt.md`. It is still in git, but the working tree deletes it now. Most
of its main choices are still in the game:

- real 3D at a low resolution, and not stacked sprites
- Rapier for the physics, and not cannon-es
- an orthographic camera that moves in whole pixels
- a simulation that is separate from the graphics
- the same type of command for the player and the bots
- only assets with a free license

One choice changed: the document proposed a rusty junkyard at dusk, but the game got a neon night (D020, D040).

### Timeline

| Date  | Work                                                                                                  |
| ----- | ----------------------------------------------------------------------------------------------------- |
| 12-20 | First truck, look, weather, combat, bots, match, powerups, first truck types and powers               |
| 12-21 | Mammoth, replay and determinism checks, first recorded sounds, start of the new arenas                |
| 12-22 | Crash lab, truck sound lab, power sounds, arenas, Hades, Junkburner, Bunker and Hornet                |
| 12-23 | Sparks at a hit, and a new power for Hornet. Cactus replaces Bunker, and Bully is new (not committed) |

### Who does what

Claude works on the code with the developer, and the commits name it as co-author. The developer gives the briefs, decides what
feels, looks and sounds right, and approves changes to the core contracts. The decision log has 89 entries. They also
record the rejected options, so that nobody tries a failed idea again without a reason.

The game is in phase 7 of [the roadmap](../docs/game/roadmap.md): audio and polish. Phase 8 is online play, and it has
not started.

## 2. How the game works

### A match

1. The player selects a truck, an arena, the number of bots, the difficulty and the HP in the garage.
2. A 3-2-1 countdown starts the match.
3. The trucks ram and crush each other, use their powers and collect boost, repair and shield powerups.
4. The last truck with HP wins, and the game shows the results.

The default is 5 bots and 2000 HP. The arenas are Junkyard, Stadium and Parking.

### Technologies

| Part               | Technology                                         |
| ------------------ | -------------------------------------------------- |
| Language, build    | TypeScript, Vite 8, pnpm                           |
| 3D graphics        | Three.js, with our own render passes               |
| Physics            | Rapier 0.21.0, with an exact version               |
| Menus and HUD      | React 19 and Zustand                               |
| Sound              | Web Audio, with an `AudioWorklet` for the engine   |
| Tests              | Vitest and Playwright                              |
| Debug tools        | lil-gui and stats.js                               |
| Architecture check | ESLint with import rules for each layer, and madge |

React is only a thin shell. It shows the menus and the HUD, and it never renders for each frame.

### From a key to the screen

1. The keyboard and the bots each make an `InputCommand`: throttle, steer, brake, boost, power and so on.
2. The simulation reads all commands and calculates one step of exactly 1/60 second.
3. The renderer draws a state between the last two steps, so the movement is smooth at any frame rate.
4. The simulation also sends events, such as a hit. The graphics and the sound react to them.
5. The HUD gets a small snapshot, at most 10 times per second.

### Why the simulation is separate

With the same start and the same commands, the simulation always gives the same result. It uses no real time, no
`Math.random` and no standard `Math.sin`, because browsers can calculate the last digits differently. This makes three
things possible: exact replays, fast matches in tests, and online play later.

### Driving and damage

Each wheel is a ray that looks for the ground, with a spring. Extra forces help with the drift, the control in the air
and the return to the wheels after a roll. These forces are not realistic, but they make the driving fun.

The damage comes from the closing speed, the angle and the mass. A hit with the nose into the side of another truck is
the best ram. A truck that lands on another truck does three times the damage. A ram also pushes the target away.

### The pixel look

The game draws the 3D scene at 480×270 and enlarges it by a whole number. Further passes add outlines, fog and glow. The
palette pass then changes each pixel to the nearest color of a small palette. The result looks like pixel art, but it
is real 3D.

## 3. How a new truck is added

1. **Brief.** The developer writes the idea, the power, the look, the sounds and the limits. `specs/bully.md` and
   `specs/cactus.md` are the two newest briefs.
2. **Tuning.** A file in `src/data/trucks/` gives the mass, the speed, the grip and the power values. The game finds the
   file automatically, and the file name is the id of the truck.
3. **Name and text.** `src/data/match.json` gets the name of the truck and the text of its power.
4. **Power rule.** A new power needs a rule in `src/sim/powers/`, its type and a test. A truck with an existing power
   does not need this step.
5. **Look.** The truck gets a paint map, a body model, moving parts, and effects for its power.
6. **Sound.** The power gets one loop and at most one extra layer for its strike.
7. **Balance.** The bots play matches with one truck of each type.
8. **Records.** The docs change, and the developer approves the new reference value of the bot match test.

The cost is mostly in the new power and the look. The Bunker commit changed 32 files, and the Hornet commit changed 30.

### The trucks now

| Truck      | Power         | Main idea                                                     |
| ---------- | ------------- | ------------------------------------------------------------- |
| Thunder    | Thunder Punch | The next hard hit also stuns                                  |
| Junkburner | Full Send     | A strong launch forward                                       |
| Frost      | Cryo Mode     | The first punch chills a truck, and the second one freezes it |
| Mammoth    | Stampede      | The next hard hit throws the target away                      |
| Hades      | Ignite        | Sets a truck on fire                                          |
| Cactus     | Spikes Out    | A truck that rams it takes the damage instead                 |
| Hornet     | Sting         | A dash that escapes a hit or makes the next hit stronger      |
| Bully      | Plow          | Gets heavy and drives through the other trucks                |

Not each idea survived. Cactus replaced Bunker, because the developer found Bunker boring (D088). Cyberpunk was the weakest truck, and Junkburner replaced it (D078). Dracula and Toxic did not
fit the game (D077). Ghost was rejected before the build (D062).

Hornet shows how a power changes after playtests. The first Sting was a stronger hit from the side or the rear. Then
Sidestep moved the truck to the side, but the movement felt wrong (D086). Now Sting is a short dash to the front (D087).

## 4. How trucks are tested with bots

The tests start the real simulation with the real physics in Node. They use no browser and no fake physics. Physics is
sensitive to small changes, so most tests check a limit over many seeds, and not one exact result.

| Test           | Question                                     | Limit                                                                   |
| -------------- | -------------------------------------------- | ----------------------------------------------------------------------- |
| Bot attack     | Can a bot hit a target that does not move?   | Within 10 s, for 10 seeds                                               |
| Bot stuck      | Does a bot get free?                         | Within 3 s, in a match of 60 s                                          |
| Full match     | Do 8 bots finish a match?                    | A winner within 3 minutes in at least 85% of 40 seeds. The goal is 95%  |
| Balance        | Is one truck too strong?                     | 48 matches: more than 80% have a winner, and no type wins more than 60% |
| Power tests    | Does each power obey its rules?              | The newer powers have their own test files                              |
| Golden hash    | Did the behavior change by accident?         | The same checksum after 600 steps, in Node, Chromium and Firefox        |
| Bot match hash | The same question, with all types and powers | The same checksum after 1800 steps with 8 bots                          |

### Balance work

The balance test only finds large errors, because 48 matches give noisy results (D064). For tuning, larger sets of 300
matches are used. The spawn order rotates, so no truck always gets the best position. The goal is that no type wins more
than 24%.

The last recorded set had 280 matches with a winner (D088, D089):

| Truck      | Wins | Share |
| ---------- | ---- | ----- |
| Hornet     | 50   | 18%   |
| Cactus     | 41   | 15%   |
| Mammoth    | 38   | 14%   |
| Hades      | 35   | 13%   |
| Bully      | 32   | 11%   |
| Thunder    | 30   | 11%   |
| Frost      | 29   | 10%   |
| Junkburner | 25   | 9%    |

No type is above the goal of 24%.

### Why the game has hashes

A hash is a short fingerprint of a large amount of data. At the end of a fixed match, the test calculates the MD5 of the
state of the simulation. If one number in that state is different, the hash is also different. The correct hashes are in
`src/test-lib/determinism-hashes.ts`, and the test compares the new result with them.

The hashes have three purposes:

- **They find accidental changes.** The other tests check limits, so they can miss a small change in the physics. A hash
  finds each change in its match.
- **They prove that the simulation is deterministic.** Node, Chromium and Firefox must give the same hash. Replays and
  online play need this.
- **They protect against updates.** A new version of Rapier can change the physics, so it needs a new hash and approval.

There are two hashes, because one match cannot cover everything:

| Hash             | Match                                      | What it covers                                                           |
| ---------------- | ------------------------------------------ | ------------------------------------------------------------------------ |
| `GOLDEN_HASH`    | One truck follows a script for 600 steps   | Driving, jump, boost, brakes and flip. No powers, no hits between trucks |
| `BOT_MATCH_HASH` | 8 bots fight for at most 1800 steps (30 s) | All truck types, powers, damage and the decisions of the bots            |

Thus the result shows where a change is. When Cactus and Bully came, only `BOT_MATCH_HASH` changed. The basic driving
stayed the same.

**A changed hash is a question, and not always a defect.** Before a task, we say if the hash must change:

| Task                                                      | Expected result                                                                                   |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| New truck, new power or new rule for the bots             | `BOT_MATCH_HASH` changes                                                                          |
| New tuning of a truck                                     | `BOT_MATCH_HASH` changes. `GOLDEN_HASH` also changes for Junkburner, because it drives the script |
| Change of the graphics, the sound or the menus            | No hash changes                                                                                   |
| Cleanup of the code, or a rename that changes no behavior | No hash changes                                                                                   |

This is why Claude writes notes such as: "The rename must not change the bot match hash, but I did not verify this. If
the hash changes, I will stop and ask you." The note has three parts:

1. **The expectation.** A rename changes only a name, so the match must stay the same.
2. **The honest status.** Claude did not run the test, because the project rules say that tests run only on request.
3. **The stop rule.** A different hash means that the rename changed more than a name. A new hash would hide that error.

A rename is not always safe. The name that the player sees is only in `match.json`, so its change is safe. The id of a
truck is its file name. The id is part of the hashed state, and it also decides the order of the trucks in the bot match.
Thus a new id can change `BOT_MATCH_HASH`, although no rule of the game changed.

When a hash changes:

1. Find out why it changed.
2. If the change was not intended, correct the code and keep the old hash.
3. If the change was intended, ask the developer for approval. Then update the hash in the same commit.
4. If Node and a browser give different hashes, never update the hash. The simulation is not deterministic, and that is
   a defect.

A hash has limits. It shows that something changed, but it does not show what changed or if the game is better. It also
finds only changes that its match uses.

### What the bots cannot prove

- The bots do not use each power equally well. A weak result can come from the bot, and not from the truck.
- The matches do not show if a truck is fun. For example, the numbers of Hades have no
  playtest by the developer.

## 5. How the bots work

The bots use rules, and not machine learning. Before each simulation step, a bot reads the state and makes the same type
of command as the player. It cannot move a truck directly. It has the same engine, grip and cooldowns as a player with
the same truck.

### The three modes

- **Charge:** select a target and drive into it. This is the normal mode.
- **Recover:** drive in reverse for a short time after a hit, to get space for the next ram.
- **Unstick:** drive in reverse and turn when the truck does not move. The second try also uses the flip.

### The decisions in a charge

1. **Target.** Every 0.5 s, the bot gives points to each truck. Near trucks, weak trucks and recent attackers get more
   points. The bot changes its target only if the new one is 25% better.
2. **Powerup.** If a useful powerup is within 20 m, the bot drives to it first.
3. **Aim.** The bot aims at the place where the target will be, at most 1.2 s ahead.
4. **Commit.** Within 6 m, the bot can change its steering only slowly. Thus a player can dodge at the last moment.
5. **Walls.** Three probes look ahead and to both sides, and the bot turns away from walls and fixed obstacles.
6. **Boost and power.** The bot uses them when the target is near and almost straight ahead.

If a bot pushes or circles its target without a result, it drives back and starts a new run.

### Difficulty

The difficulty changes the skill of the bot, and not the strength of its truck.

| Value                                | Easy   | Normal | Hard   |
| ------------------------------------ | ------ | ------ | ------ |
| Reaction delay                       | 0.30 s | 0.15 s | 0.07 s |
| Random steering error                | 0.25   | 0.12   | 0.04   |
| Aim ahead of the target              | none   | 60%    | full   |
| Chance to boost                      | 20%    | 60%    | 100%   |
| Limit of bots that attack the player | 2      | 2      | none   |

### Limits

The bots do not plan a path. They do not use ramps on purpose, and they ignore the obstacles that can move. They also do not
try to escape from an attack. As a defense, a bot with Cactus uses its spikes when another truck comes near.

## 6. The problems with sound

The main problem was always the same: the sounds were correct in theory, but they sounded artificial, thin or weak.

### The engine: four attempts

1. **A simple tone with noise.** The developer rejected it, because it did not sound like a V8.
2. **A V8 synthesizer** (D037). It made one pulse for each cylinder in the real firing order, with distortion and exhaust
   resonance. It was better, but it did not sound dangerous.
3. **Loops from an engine simulator.** The open-source `engine-sim` rendered a large V8 at six speeds, and the game mixed
   the loops. This version was also replaced.
4. **A live engine from the sound lab** (D069). The developer compared several engines and selected "Big block". It adds
   exhaust, bark, low bass, a blower whine, intake noise and crackle. It follows the engine speed and the load all the
   time. Later it became about 6 dB louder.

### The crashes: three attempts

1. **Synthetic crashes** were not realistic.
2. **Recorded crashes** from Freesound (D066) were real recordings, but in the game they still sounded thin, "like a pipe
   strike".
3. **Layered crashes from a crash lab** (D068). The developer compared 9 sets in the garage and selected the synthetic
   set `crush`. It has four sizes, from light to huge.

Three other causes made the crashes sound bad:

- **Too many crashes.** One long push sent a new hit every 0.4 s, and each hit played a full crash. Now one contact plays
  one crash.
- **The mix.** The research found that a compressor probably made large and small hits almost equally loud. This is a
  calculation in the research, and not a measurement.
- **The engine.** The engine and the crash used the same low tones, so the engine hid the crash. This also comes from
  the research.

### The browser trap

For a time, the other browser of the developer could not decode the Ogg files. Only the backup synthesizer played there,
and some values were tuned for the wrong sound. Those values were reset. The error message now names the file.

### The powers

The first research gave each power many phases, such as start, loop, boom and end. The versions sounded alike, and the
set was too complex. Now each power has one loop and at most one strike layer (D070, D071).

These sounds are not one tone or one recording. The code builds them from many small random events, for example
short sparks for Thunder. Full Send first had a turbine sound. The developer did not like it, so it now uses the
layers of the nitro sound (D079).

### What we learned

- **Steady, clean tones sound artificial.** Dense, short and irregular sounds are more natural.
- **A recording is not automatically better.** The final engine, crashes and powers are synthetic. The drift is still a
  recording.
- **A sound needs a test in the match.** The engine hides quiet starts, so the power loops start loud. The engine also
  gets quieter for a moment at a power strike.
- **Comparison works better than theory.** The best step was a bench in the garage, where the developer heard many
  versions and selected one.

### Still open

- The developer must still confirm that the engine sounds like a large and dangerous truck.
- Several power sounds have no check in a real match.
- The live engine has no test in Firefox or Safari.
- The game has no music and no announcer.

## 7. What is next

1. Playtest Hornet, Cactus and Bully, and give the bots their own rules for Sting.
2. Finish phase 7: performance, sound checks and playtests.
3. Start phase 8, online play. The separate simulation prepares for it, but no network code exists yet.

For more detail, read [the architecture](../docs/architecture.md), [the bots](../docs/game/bot-ai.md),
[the trucks](../docs/game/characters.md), [the audio](../docs/game/audio.md), [the tests](../docs/tests/README.md) and
[the known limits](../docs/shortcuts.md).
