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

2026-12-20 · Accepted

**Why:** Characters need damage and bots. The replay and serialization tests then cover the powers too.
**Rejected:** To add them after the determinism phase, because its proofs would be old.

## D014 — The golden hash runs only in Node until Phase 6

2026-12-20 · Accepted. Replaced by D063.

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

## D017 — Forward throttle lifts the nose in the air

2026-12-20 · Accepted

**Why:** The player usually holds W during a jump. In a script, the truck then landed on its nose or rolled over when
the throttle lowered the nose. With the opposite sign, all 8 jumps ended upright.
**Rejected:** Forward throttle that lowers the nose.
**Look at it again when:** The dev plays milestone 1.

## D018 — The truck look is our own code and data

2026-12-20 · Proposed

**Why:** The dev wants a detailed truck in the style of the [reference pictures](./game/truck-look.md). Parts from
geometry and painted pixel maps give this look and have no license risk.
**Rejected:** A downloaded CC0 model, because a low-poly kit probably does not have this look. The candidates are not
checked.
**Look at it again when:** The dev judges the truck at the end of milestone 2.

## D019 — The art resolution stays at 480×270, with a `viewHeight` of 18

2026-12-20 · Accepted

**Why:** The truck is clear at this size, with approximately 85 art pixels. The pixels stay large.
**Cost:** The view is 32 m wide and not 46 m. At 25 m/s, the player sees obstacles later.
**Rejected:** 640×360. It changes invariant 8 of `CLAUDE.md`, the pixels look smaller, and each pass has 1.8 times as many
pixels.
**Look at it again when:** A match has bots, and the dev sees too little of the arena.

## D020 — The theme is an arcane cyberpunk night, with the palette "Neon Night"

2026-12-20 · Accepted

**Why:** The dev asked for more arcane and more cyberpunk colors, with two
[reference pictures](./game/truck-look.md). Dark navy and violet ground makes the cyan and magenta parts clear.
**Rejected:** The first palette "Dusk Junkyard" with rust, moss and orange.
**Look at it again when:** The dev judges the exact colors, or Phase 3 adds fire.

## D021 — The truck is a long pickup with an extended cabin

2026-12-20 · Accepted

**Why:** The dev found the cabin and the bed too short. The half length of the chassis is now 2.35 m (before: 1.9 m), and
the half wheelbase is 1.7 m (before: 1.4 m).
**Cost:** The colliders are longer too, so the turning circle is wider. The air torques are 1.4–1.5 times larger, to
compensate for the larger inertia.
**Rejected:** A longer look on the old colliders, because the truck would go into walls.
**Look at it again when:** The dev drives the longer truck.

## D022 — The truck has two times the engine force, but the same top speed

2026-12-20 · Accepted

**Why:** The dev said that the truck drives like a normal car. Each rear wheel now has 18,000 N (before: 9,000 N), and the
boost starts with 3 m/s (before: 1.5 m/s). The boost factor is 1.5 (before: 1.6), and the maximum steer is 0.6 rad
(before: 0.55 rad).
**Rejected:** 22,000 N, because the truck then falls on its back with boost.
**Look at it again when:** The dev drives it.

## D023 — The truck has a curved body and toon shading

2026-12-20 · Accepted

**Why:** The dev found the truck too rectangular, and gave [pictures](./game/truck-look.md) of the preferred pixel style.
The body now has round arches, a curved hood and roof, a roll cage and tubes. Three flat tones replace the soft light.
**Cost:** The triangle limit for each truck is 3,500 (before: 3,000). The roof lamps and the exhaust pipes are removed.
**Look at it again when:** Eight trucks are in the arena, or the dev judges the look.

## D024 — The game has no jump

2026-12-20 · Accepted

**Why:** The dev decided it after driving the truck. Ramps give the jumps.
**Cost:** The `jump` field of `InputCommand` has no use. Its removal needs a separate approval.

## D025 — Space is the brake, and reverse shows no brake lights

2026-12-20 · Accepted

**Why:** The dev asked for it. Space uses the `handbrake` field of `InputCommand`, brakes all wheels and stops the engine.
The rear still slides in a turn. The brake lights are on only while the truck brakes, so they go off when S drives it to
the rear.
**Rejected:** A handbrake that only removes the grip of the rear wheels.

## D026 — Violet outlines, cyan against magenta light, a wet floor and cloud shadows

2026-12-20 · Accepted

**Why:** The dev asked to try these four parts of the style notes before the rest of Phase 2. Each effect has its own
strength in `src/data/render.json`, so the dev can remove one and keep the others. The reflections are real, from a third
draw of the scene, so each truck, flame and neon line reflects without extra code.
**Rejected:** Painted reflections, because they do not follow the trucks. Sprites and depth blur, for the reasons in the
roadmap.

## D027 — The start of the boost lifts the nose

2026-12-20 · Accepted

**Why:** The dev asked for a nose that goes higher when the nitro starts. A torque guides the nose to about 19° from
standstill, and to a smaller angle at speed.
**Cost:** The truck does not steer while its front wheels are off the ground, for 1.1 s at most on flat ground.
**Rejected:** One impulse at the start, because a little more impulse turns the truck over on its back.
**Look at it again when:** The dev plays the build.

## D028 — The truck has a shell collider and wheel cylinders

2026-12-20 · Accepted

**Why:** The dev saw the cabin in the floor when the truck lies on its roof, and a tire in the side of a ramp. The only
collider was a box without the cabin and the wheels. The new shapes have no mass, so they do not change the driving on
flat ground. The self-right now starts at a lean of 53° (before: 73°), because in a script some trucks stayed on their
side.
**Cost:** With nitro on a ramp, the nose can go higher than before: 55° in one script, and the truck landed on its wheels.
**Rejected:** Cylinders that follow the suspension, because they can hit the floor before the ray at a landing.

## D029 — The boost does not work in reverse

2026-12-20 · Proposed

**Why:** The dev wrote that the nitro cannot be used when the truck goes back. Before, Shift and S gave a push to the
front and emptied the meter.
**Rejected:** A boost to the rear.

## D030 — The first truck type is "Cyberpunk", with armor parts and calm tires

2026-12-20 · Accepted. D078 replaces the truck

**Why:** The dev gave a list for a cyberpunk truck, and selected the name for now. The truck has side skirts, a light bar, a
spoiler, an antenna, a sign on the roof, and light on the floor. After the first look, the dev asked for a more subtle and
angular glow, thin light strips at the rear, and a typical front light. The tires are dark and calm, so that the neon is clear.
The curves of D023 stay, but the edges are a little harder. The colors, the size and the driving stay the same.
**Rejected:** A body with only flat, angular panels, because the dev likes the curves. New map details, which wait for
Phase 2.
**Look at it again when:** A second truck type exists.

## D031 — The view becomes larger with the speed

2026-12-20 · Proposed

**Why:** The dev asked for a subtle effect. The height of the view goes from 18 m to 21 m at 30 m/s (D035). It changes slowly, and it
rests while the speed is almost constant. D019 stays correct for a truck that stands.
**Cost:** During the change, static edges can shimmer, because the grid of art pixels changes its size.
**Look at it again when:** The dev plays the build.

## D032 — The truck turns more strongly through more tire grip

2026-12-20 · Proposed

**Why:** The dev asked for a stronger and faster turn. The friction slip goes from 3 to 5 at the front and from 2.5 to 4.6 at
the rear. The wheels steer at 4.5 rad/s instead of 3 rad/s. The numbers are in `docs/game/physics.md`.
**Rejected:** A larger wheel angle, because the measured turn becomes wider. More grip only at the front, because the truck
then spins with the boost.
**Look at it again when:** The dev plays the build.

## D033 — The light on the floor is a rune circle with a soft, dithered glow

2026-12-20 · Proposed

**Why:** The dev said that the hard edges of the first light look like neon signs and not like light. Then the dev gave a
style note for a rune circle, and asked for a subtle version. The front beams are normal and equal for all truck types, so
the circle is the typical light of this type. The lines are sharp, but the glow and the beams fade in a few levels with a Bayer dither.
The colors come from the palette and not from the note (invariant 9). This replaces the angular glow of D030.
**Rejected:** Flat polygons with hard edges. A sprite, because a shader keeps lines of one pixel at each angle and zoom.
**Look at it again when:** The bloom and the palette pass of Phase 2 exist.

## D034 — The truck loses its speed quickly without a throttle

2026-12-20 · Accepted

**Why:** The dev asked for it. `rollingBrake` goes from 5 to 60. Space and S still stop the truck much faster (1.65 s from
20 m/s).
**Look at it again when:** The dev plays the build.

## D035 — A drift assist, and a top speed that is difficult to reach without nitro

2026-12-20 · Accepted

**Why:** The dev said that the truck stops unnaturally in a turn with the brake, and asked for more drift in all turns. The
dev also asked for a higher top speed that is difficult to reach without nitro. An assist now guides the slide angle.
Space and S drift in the same way when the player steers. The top speed goes from 25 to 32 m/s, and from 32 to 40 m/s with
boost. The engine force fades over 80% of the top speed, not 30%. The camera reaches its largest view at 30 m/s.
This replaces "the same top speed" of D022 and the grip values of D032. The rest of D025 stays: Space brakes all wheels.
**Rejected:** Only less tire grip, because the truck then spins and stops. Only a weaker brake, because the sideways tires
still stop the truck.
**Look at it again when:** The dev plays the build.

## D036 — The truck turns and drifts while the boost holds its nose up

2026-12-20 · Accepted

**Why:** The dev said that it is difficult to turn with nitro, and asked to permit a turn while the front is up. The nose lift
(D027) holds the front tires in the air, so they gave no side force. Now each front wheel in the air gives a side force that
follows the steer. The slide angle is also larger with boost (`boostSine`). The nose lift does not change.
**Rejected:** A smaller nose lift while the player steers, because the dev likes the lift. A side force of 75,000 N, because the
slide becomes large and a slalom reaches 46 m/s.
**Look at it again when:** The dev plays the build.

## D037 — The engine sound is synthetic exhaust pulses, not a simple waveform

2026-12-20 · Accepted

**Why:** The first sound was a sawtooth with noise, and the dev rejected it because it did not sound like a V8. Now each
cylinder makes its own pulse, in the firing order of a V8 with one bank quieter than the other. This gives the uneven
rumble. Distortion and fixed exhaust resonances give the growl. Refer to [audio.md](./game/audio.md).
**Rejected:** A sawtooth with a different filter, because all its pulses are equal. Recorded loops now, because each file
needs a license check, and Phase 7 plans them.
**Look at it again when:** Phase 7 starts.

## D038 — The truck turns slightly less strongly

2026-12-20 · Accepted

**Why:** The dev said that the turns are a little too severe. A 90° turn now takes 10–17% longer, with and without nitro. The
wheels also turn more slowly, so a turn starts more softly. This changes the values of D032, D035 and D036, not their rules.
**Rejected:** A change of only one value, because the turn then stays almost the same.
**Look at it again when:** The dev plays the build.

## D039 — The turn with boost starts gradually and has no stops

2026-12-20 · Accepted

**Why:** The dev said that the truck suddenly turns at some point with nitro. The side force of D036 went from zero to full in
one tick, when the front tires left the ground. Then the damping of the drift started suddenly, and the rotation went from
228°/s to 22°/s and up again. Now the force grows over 0.2 s, and the damping with boost is continuous.
**Rejected:** A force that also fades out after the landing, because the tires have grip again and the truck jumps to the side.
The continuous damping without boost, because it makes the drift with a brake smaller.
**Look at it again when:** The dev plays the build.

## D040 — The arena is a neutral rainy night, and the trucks have the neon

2026-12-20 · Accepted

**Why:** Many truck types will drive there, and each type has its own style. A neutral arena agrees with all of them. The
mood comes from `docs/game/references/palette-neon-rain.png`. The final picture has only the 19 colors of the palette, so
that the look is consistent. The props come from our own code, and they stand only where a truck cannot drive, so the sim
and the golden hash do not change. The rain replaces the ash.
**Rejected:** Neon lane lines, chevrons, hexagon grates and glowing curbs, because they copy the cyberpunk style. New
neutral colors, because the dev prefers one consistent palette. Props that a truck can hit, because they change the sim.
**Look at it again when:** The dev sees the arena in the build, or a palette color does not give a neutral arena.

## D041 — The last color step maps each pixel to the nearest palette color

2026-12-20 · Accepted

**Why:** Light and effects can use free colors, and one step makes all of them correct. New effects need no extra work.
This ends the exception of D010. The game makes the lookup texture at the start, so it always agrees with the palette file.
**Cost:** A mixed color can jump to a different ramp.
**Rejected:** Materials that select a step of their own ramp, because each material, light and effect then needs its own
shader. An offline script for the lookup, because its output can become old.
**Look at it again when:** Phase 3 adds fire and sparks, or the jumps disturb the dev.

**Changed by D072:** the ground selects its own tone, and there are two lookup textures.

## D042 — Some lamps hang on cables above the arena

2026-12-20 · Accepted

**Why:** The camera shows approximately 32 × 30 m, so lamps behind the walls are not visible from the center. The lamps and
the cables are only visual, and no truck can hit them.
**Rejected:** All lamps behind the walls.
**Look at it again when:** The dev sees the arena in the build, or a truck flies through a lamp.

## D043 — The weather is a setting, and sunny is the default

2026-12-20 · Accepted

**Why:** The dev likes the rain, but wants it only as one of the weathers. The default is a sunny day without rain, fog and
puddles. This changes D040 and the night of D020: the rainy night is now the weather "rain". The other parts of D040 stay.
The neon on the floor is stronger in the sun, because the dev said that it was not clear.
**Cost:** The palette has no warm colors, so the sunny day is blue. The tops of the walls are violet.
**Rejected:** New palette colors for the day, because the dev prefers one consistent palette.
**Look at it again when:** The players can select the weather, or a match selects it from the seed.

## D044 — One HP value for each truck, and the parts are only visual

2026-12-20 · Accepted

**Why:** Parts with their own HP and real bodies add much code and give little gameplay. The dev asked if the realism is
necessary. At 50% HP, 25% HP and at the elimination, panels fly off as a visual effect.
**Rejected:** HP for the bumper, the hood, the doors and the wheels, and lost parts as physics bodies.
**Look at it again when:** Playtests show that the damage is not clear to the player.

## D045 — Hits come from the contacts after the step

2026-12-20 · Proposed

**Why:** The collision events of Rapier need a flag on each collider, and the flag changes the golden hash. The sim reads
`world.contactPair` after the step and uses the state before the step. One cooldown of 0.4 s covers all hits of a pair.
A ram damages both trucks by their share of the closing speed. A crush uses the full relative speed and the chassis
center of the attacker.
**Rejected:** Collision events. The lowest point of the attacker for the crush, because it gave 0 crushes in 20 landings.
**Look at it again when:** The contact polling costs too much time with 6 trucks.

## D046 — A truck explodes at its elimination

2026-12-20 · Proposed

**Why:** The dev wants to see a blast, flames and smoke when a truck dies. The renderer shows it: blocks of fire fly away,
and then the wreck burns with dark smoke until the respawn. The sim has no change, and the colors come from the palette.
**Rejected:** An explosion impulse in the sim, because it changes the physics and the golden hash.
**Look at it again when:** Milestone 3 adds the hitstop, the shake and the crash sounds.

## D047 — The sim sends a `landed` event

2026-12-20 · Accepted

**Why:** The landing sound needs the moment and the fall speed. A truck with no wheel contact before the step and a wheel
contact after it sends `landed`, if it fell faster than 3 m/s. The dev approved the new event.
**Rejected:** The audio layer finds the landing from the snapshots, because the sim already knows the contacts.
**Look at it again when:** Bots get their own landing sounds, or a landing gives damage.

## D048 — A ram pushes the hit truck

2026-12-20 · Proposed

**Why:** The dev wants a hit to feel like a blast. The physics alone gives only a small push. The sim gives the hit truck
an impulse away from the attacker and up, by the damage. A crush has no push. A strong hit also throws panels (D085 removes the fire).
**Cost:** The trucks fly more, so a truck can turn over more often.
**Look at it again when:** Bots ram, or the push is too strong in a playtest.

## D049 — The bots run before the step, outside `SimState`

2026-12-20 · Proposed

**Why:** A bot only writes an `InputCommand`, the same as the keyboard. `Bots` in `src/sim/ai/` reads the state and the
events of the last tick, and `game/` gives its commands to `sim.step()`. Thus, the golden hash and `SimEvent` do not
change. The bots have their own generator, from the match seed. The wall probes use the arena data, not ray casts.
**Cost:** The memory, the observations and the generator of the bots are not in the serialized state.
**Look at it again when:** Phase 6 adds replay and serialization, or Phase 8 runs bots on the server.

## D050 — The countdown is a start tick, and the winner is a function

2026-12-20 · Proposed

**Why:** `SimOptions.startTick` gives the trucks no commands before that tick, so the countdown is a game rule in the
sim. `winnerOf(state)` in `src/sim/match/` finds the last truck with HP. Thus, `SimEvent` and the golden hash do not
change. `game/` counts the KOs, crushes and damage for the results from the events. The menu sets the number of bots,
the difficulty and the HP of all trucks.
**Cost:** The sim does not know when the match ends. A server must also call `winnerOf`.
**Look at it again when:** Phase 6 adds replay, or Phase 8 adds a server.

## D051 — Fire gives no damage

2026-12-20 · Proposed

**Why:** The dev wants a truck with one bar of HP to stay alive. A truck below 10% HP still burns, but
`fire.damagePerSecond` is 0. The `burnTrucks` code stays, and its tests use their own value. The start HP of a match is
2000 (`defaultHp` in `match.json`), and the menu can change it. The countdown and the KO counter use our own 5×7 pixel
font in `PixelText`, drawn as squares.
**Cost:** A truck with low HP is not in a hurry, and a match can take longer.
**Look at it again when:** The dev plays a match with 5 bots.

## D052 — The map store changes its array in place

2026-12-20 · Proposed

**Why:** The map needs the positions of all trucks, but the HUD store has only primitives. `map-store` has an array that
`game/` changes in place at 10 Hz, and a `version` number. Only `Minimap` renders again when the version changes, so
the write allocates no array.
**Cost:** The array is mutable. A component must read it only when `version` changes.
**Look at it again when:** The HUD needs other lists, for example arrows to threats.

## D053 — Powerups are a sim system with pads in the arena data

2026-12-20 · Proposed

D116 replaces the random types, the nitro refill and the places of the pads.

**Why:** `collectPowerups` in `src/sim/powerups/` runs after the landings in each tick. The pads are in
`ArenaData.pads`, and their state is in `SimState.pads`. A pad gets a random type from `nextRandom(state.rng)` at the
start and at each respawn. A truck on the floor within 2.5 m of a full pad takes the powerup, and the sim sends a
`pickup` event. The tuning is in `combat.json` under `powerups`, so `damageTruck` gets the shield share from the combat
tuning. A shield is `TruckState.shieldTicks`. The golden hash did not change, because the scripted truck touches no pad.
**Cost:** Repair adds HP only. Parts do not come back.
**Look at it again when:** Phase 5 adds powers and status effects.

## D054 — A punch is a ram hit, and a power is a field in the truck data

2026-12-20 · Proposed

**Why:** The game has no punch action. A "punch" of a power is a `hit` event of the truck as the attacker, with at least
`minDamage`. So the powers need no new input other than `InputCommand.power`, which replaces the unused `jump` field
(approved by the dev). A power is an optional field in `TruckTuning`, for example `thunder`, so a type has one power at
most, and a new type with an existing power needs only a data file and a paint. `updatePowers` in `src/sim/powers/`
runs directly after `resolveHits`. A release sends one `power` event (approved by the dev), and the timers are in
`TruckState`.
**Rejected:** A new punch key, because ramming is the combat of the game. A `kind` string in the data, because JSON
gives no literal type.
**Look at it again when:** The EMP or Cryo Mode needs a shape that one field per power does not give.

## D055 — A stun gives neutral commands, with a time of immunity

2026-12-20 · Proposed

**Why:** A stunned truck gets `NEUTRAL` in `Sim.step`, so it cannot drive, boost or use its power, but its physics
continues. After a stun, a new stun cannot start for `combat.stun.immuneSeconds` (2 s), so repeated stuns cannot lock a
truck.
**Look at it again when:** Cryo Mode adds the freeze.

## D056 — The player selects the truck type, and the bots take the types in turn

2026-12-20 · Proposed

**Why:** The menu has a "Truck" choice from `match.trucks`. Bot n gets the type `match.trucks[n % count]`, so each
match has a mix of the types without a new choice in the menu. A bot presses the power key when a target is nearer than
`ai.power.maxDistance` and in front of it.
**Look at it again when:** The balance test of Phase 5 needs a fixed mix.

## D057 — The garage is the menu background, with the real renderer

2026-12-20 · Proposed

**Why:** The player must see the selected truck before the match. `Garage` in `src/game/` creates a `Renderer` with the
arena and one truck that turns on the first spawn point, closer than in a match (`src/data/garage.json`). No sim runs.
The garage writes a state for the renderer in each frame, and it spawns the truck again when the "Truck" choice
changes. So the preview has the same palette, outlines and paint as the match.
**Rejected:** A second, small Three.js scene in `ui/`, because `ui/` cannot import `three`, and the look would differ.
**Look at it again when:** The garage needs more than one truck, or a menu without the arena.

## D058 — Thunder gets its own 3D parts and a `volt` palette ramp

2026-12-20 · Proposed

**Why:** The design brief needs a truck that looks electric, not only a new color. The parts are built in 3D with
`MeshBuilder`, because D009 rejects sprites. `createBodyGeometry` takes the truck type, which selects the tones and
the parts of each type (Thunder, Frost, and Cyberpunk for `default`). The flickering parts and the arcs use the glow material on the effect layer. The new ramp `volt`
(#ffc84a, #ffe53d) is in the neon colors, so it glows. The dev asked for a strong yellow in place of the pale #f5ec97
of the brief. The ramp `blue` (#233386, #374db7, #608fdd) gives the body a clear blue, because the lit `navy` tones
looked purple next to Cyberpunk. The first tone is #233386, not the #233379 of the brief, because #233379 has the same lookup cell as `navy[1]`. `GroundLight` gets `uSymbol` for the symbol of the type.
**Rejected:** A sprite for each state (D009). Chrome white for the yellow accent, because it does not look electric.
**Look at it again when:** A fourth type comes. Then the parts of each type should move to their own file.

## D059 — Dracula: a file for each type, and the `blood` and `bone` ramps

2026-12-20 · Proposed

**Why:** Dracula is the fourth type, so the parts of each type moved to their own file, as D058 said. `mesh-builder.ts`
has `MeshBuilder` and the shared shapes, and `truck-tones.ts` has the tones. `thunder-geometry.ts`,
`cyber-geometry.ts`, `frost-geometry.ts` and `dracula-geometry.ts` have the parts of the types. `truck-geometry.ts`
keeps the shared parts, the wheels and the selection of the type. The brief needs crimson and bone, so the palette
gets `blood` (#5a0c1a, #c0162c, #f0383c, #ff9a8c) and `bone` (#e8ddb8). The dev asked for red and black in place of the pink crimson of the brief. `blood[1]` and `blood[2]` are neon colors. The
cape is a separate mesh with 4 prepared geometries, and the view selects one each 8 ticks. This allocates nothing.
**Rejected:** A sprite for the cape (D009). A cape that bends in a vertex shader, because stepped rows look more like
pixel art. Thunder, Frost and Dracula have their own tail light shapes (`TAILS` in `truck-geometry.ts`). The brake lamps are a
bright copy of that shape. Cyberpunk keeps the strips of the rear paint map.

## D060 — Toxic: the `teal`, `toxic` and `hazard` ramps

2026-12-20 · Replaced by D077

**Why:** The dev asked for a green truck with orange accents. `teal` (#173a3f, #2c6662, #4f9a86) is the body, so that
Toxic does not look like the blue Thunder. `toxic` (#3d7a77, #79d99a, #7cff5b) is the glow of the brief, and `hazard`
(#b8481a, #ff8a2a) is the warning accent. `toxic[1]`, `toxic[2]` and `hazard[1]` are neon colors. The beacon is a
separate mesh, so the view can turn it in steps of one eighth.
**Rejected:** The `acid` ramp for the glow, because its green is darker than the brief.

## D061 — The four powers share one power timer and a trail pool

2026-12-20 · Proposed

Each type has one power field in its truck data (`thunder`, `emp`, `cryo`, `drain`, `toxic`). `PowerId` has the five
ids. The `power` SimEvent has no new fields: EMP, Drain, Cryo and Toxic push it at the release or at the start. The
frost trail and the toxic trail are segments in one fixed pool in `SimState.trails`, so the sim allocates nothing per
tick. The dev approved the `PowerId` and `SimEvent` changes and a new golden hash.
**Rejected:** A trail as a Rapier sensor, because a distance test is simpler and deterministic.

## D062 — Mammoth: a push power and the `brown` ramp

2026-12-21 · Proposed

**Why:** The dev wanted a sixth truck that only changes the ram, and rejected Ghost because invisibility changes the
game too much. Stampede loads like Thunder, and the hit pushes trucks with an impulse on their bodies. `PowerId` has
the new id `stampede`, and the `power` SimEvent did not change. The dev approved the new id. `brown` (#2e1a16, #5a3424,
#8c5a38, #c08a58) is the body ramp, and it does not glow.
**Rejected:** Ghost (invisibility), because the other players lose information, and bots and online play need special
rules.

## D063 — Phase 6: int8 commands, a game-state codec, save and restore, hashes in browsers

2026-12-21 · Proposed

**Why:** The sim now follows rule 4 of [multiplayer.md](./game/multiplayer.md): `Sim.commandOf` rounds throttle and
steer to int8 steps before it uses them, so a replay and a server see the same values. This changed the golden hash
(the dev approved it) and the paths of the bots. `serializeGameState` writes the match state with one codec for reading
and writing, so the two cannot differ. `Sim.save()` and `Sim.create(options, saved)` restore the world, build the vehicle
controllers again and load the match state. A replay stores the seed and the int8 commands, and the caller builds the
same `SimOptions`. The golden hash and a hash of a match with 8 bots and all powers run in Chromium and Firefox. This
replaces the Node-only rule of D014.
**Rejected:** A restore that sets the state of the vehicle controllers, because Rapier has no setter for the wheel
rotation. A compact format, because float64 is simple and enough for now. A replay that holds the arena and the tuning,
because the data files are the source.

## D064 — Balance after 144 bot matches: Dracula weaker, Toxic stronger

2026-12-21 · Replaced by D077

**Why:** In 144 matches with 6 types, Dracula won 31% (a fair share is 17%) and Toxic 14%. A match set of 48 was too
noisy. The numbers now are: Dracula heal 12% (was 20%), cooldown 20 s (was 16 s). Toxic damage 6% each second (was 3%),
cooldown 14 s (was 17 s), segment time 5 s (was 4 s). The result is Dracula 17%, Toxic 21%, Mammoth 22%, Thunder 15%,
Frost 15% and Cyberpunk 10%. The error of one value is about 3 points. The dev asked for a weaker Dracula. A new Toxic
power (Venom Strike) can replace these Toxic numbers.

## D065 — Toxic: Venom Strike replaces Toxic Cloud

2026-12-21 · Replaced by D077

**Why:** Toxic was the weakest type, and the dev gave a new power. Press for 5 s of Venom Strike. Each punch that lands
(`minDamage` 20) gives the target one poison stack, and one stack to each other truck in 7 m of the target (about 1.5
truck lengths). A stack lasts 3 s and gives 3% of max HP each second. A truck has 3 stacks at most. A new stack takes the
slot of the stack that ends first. A truck with poison cannot heal. Cooldown 16 s. An EMP ends the active time, but the
poison stays. The owner of a stack gets its damage, its KO and the heal that it stops. The results show one "Damage" column:
the punch damage plus the poison damage (changed by the dev). This replaces the Toxic numbers of D064. The golden hash of the bot match changed (approved by
the dev).

**Rejected:** a poison trail (the old power). A splash from the poison damage, because it makes chains. Brief sprite
sheets, because the game draws 3D meshes and particles. New hex colors, because each color comes from the palette (D041).

## D066 — Recorded CC0 sounds for crashes, walls, drift, brakes and nitro, and the `wallHit` event

2026-12-21 · Accepted

**Why:** the synthetic crashes and tire sounds are not realistic. The dev chose CC0 recordings from Freesound (15 files,
cut and normalized). The synthesizer stays as a quieter layer under the samples. A wall hit had no event, because a wall
has no id. So the sim sends a new `SimEvent`: `{ t: "wallHit"; e; dmg; impulse; pos }` (approved by the dev). Events are
not in the hash material, so the golden hash does not change.

**Rejected:** a `hit` event with `b = 0` for a wall, because the results count each `hit` as damage of a truck. Audio
that finds wall hits from the speed change of the truck, because it would guess what the sim already knows. CC-BY files,
because the project uses only assets without attribution.

## D067 — Each arena has its own palette, and the menu selects the arena

2026-12-21 · Proposed

**Why:** the dev wants a sunny dirt stadium (reference: a demolition game with a sand floor, barrels, tire stacks and
mounds) and keeps the neon junkyard as the default. D040 stays valid for the junkyard. The arena is a choice in the menu
(`arenaId` in `setup-store`, `arenas` in `match.json`). `src/game/arenas.ts` gives the arena data, the props and the
palette for an id. `dirt-day.json` has the same ramp names as `neon-night.json`, so the code that reads `ramps.cyan` or
`ramps.chrome` needs no change. Only `ink`, `navy`, the darkest `violet` and `chrome` have new colors. The trucks keep
their neon colors. The UI keeps `neon-night`, because the CSS variables come from it. The Stadium is a new
`ArenaData` with a round floor: `round` in `ArenaData` gives radius 70, a valley (radius 25, depth 3), a banked ring
(12 m wide, 6 m high) and a wall. One Rapier `trimesh` and the render meshes come from the same height profile in
`src/lib/round-arena.ts`. Bots stay off the bank (`blocked()` in `bots.ts`). Wall damage ignores contacts with a
normal that is not near-vertical, so the bank causes no damage. The Stadium has 8 spawns and 4 pads on a ring. The Parking arena (a mall lot) is a
rectangle of 120×80 m (`halfSize` and the optional `halfLength`) with the palette `asphalt-day.json`, one ramp and four
small blocks, which are the feet of the lamps.

**Rejected:** new ramp names for the dirt colors (`sand`, `dirt`), because each system that reads a ramp by name would need
a branch. Added ramps in `neon-night.json`, because the junkyard colors could jump to a new nearest color (D041). The dev
chose separate palettes.

**Look at it again when:** The dev sees the Stadium in the build, or a third arena needs a third palette.

## D068 — A long contact plays one crash, and the crashes use the `crush` files of the crash lab

2026-12-22 · Accepted

**Why:** the sim sends a hit each cooldown (0.4 s) while two trucks push or a truck drives along a wall. Each of these
hits played a full crash, so one push sounded like a row of pipe strikes. Now `ImpactSound` keeps the last time of each
contact key (the truck pair, or `-1 - e` for a wall). The first hit crashes. A hit within `contact.gapSeconds` (0.6)
plays nothing. The sim and `SimEvent` do not change. The dev compared 9 crash sets in a garage bench and selected the
synthetic `crush` set of the crash lab. It replaces the Freesound crash and wall files of D066, which are removed.
A wall hit has about 3300 N·s for each m/s, so the wall tiers have their own impulse limits.

**Rejected:**

- A new `contact` event from the sim, because it changes `SimEvent` and the audio can find the contact from the keys of
  the hits.
- A scrape loop during and after a contact, and a short engine dip after each crash. The dev did not hear an
  improvement, so the code is removed.
- The other crash sets: the Freesound files of D066, the other lab pads, and cuts of CC0 car crash recordings.

**Look at it again when:** the dev hears full crashes during one push, or the wall tiers do not match the speed.

## D069 — The truck sounds and the engine come from the truck sound lab

2026-12-22 · Proposed

**Changed by D100:** each truck type now has its own engine and nitro.

**Why:** the dev compared the pads of `specs/truck-sound-lab/` in a garage bench and selected one pad for each sound:
engine "Big block" (−1 dB), nitro "burner", brakes "plough", landing "five", backfire "cannonp", truck
destroyed "fuel" and metal scrape "push". The engine runs live in an `AudioWorklet` (`engine-core.ts`), because its
sound follows the rpm and the load each sample. The other pads are pre-rendered: each layer is an Ogg file in
`public/assets/audio/truck-lab/`, and `TruckSounds` mixes the layers as the lab player does. So the load has no CPU cost
for the generators, as with the `crush` crash set (D068). The trims are measured in the lab, so each pad has the same
loudness. The metal scrape uses the repeated hits of one contact, so the sim and `SimEvent` do not change. Nitro, drift,
brakes, backfire, landing and scrape play only for the player. Truck destroyed plays for each truck, quieter with the
distance. Crashes and wall hits do not change. The dev did not like the "concrete" drift pad in the game, so the
drift keeps the old CC0 loop of D066. D068 rejected an older scrape loop. The dev asked for this new pad.

**Replaces:** the engine-sim loops and the synthesizer of the engine, the Freesound brake and nitro files of D066,
the synthetic squeal and nitro of `DriveSound`, and the synthetic landing of `ImpactSound`. The code and the files are
removed.

**Rejected:**

- A TypeScript copy of the lab generators that renders the pads at load, because it costs CPU at each start of a match.
- A contact state in the sim for the scrape, because it changes `SimEvent`.
- An engine worklet for each bot, because of the CPU cost.

**Look at it again when:** a sound is too loud or too quiet in a match, or the worklet fails in a browser.

## D070 — The Thunder sounds are synthesized grains, tested in a garage bench

2026-12-22 · Proposed

**Why:** the research in `specs/sound-research.md` builds each power from many small random events (chirp impulses,
spark-gap trains, noise bursts), not from one sample or one oscillator. Thunder is first. The dev asked for a simple
set: a loop while the punch is loaded, and on the strike the normal crash plus a burst of electric bolts. The synth
blocks are in `power-synth.ts`, and the Thunder recipes are in `thunder-sound.ts` with the values in
`thunder-sound.json`. Each sound renders into a buffer when it plays, so each take is new. A strike ducks the engine by
5 dB for 0.5 s (`EngineSound.duck`) when the player strikes or is in its radius. The dev chose the sounds in a garage
bench. The bench stays visible in the garage (dev only) for the sounds of the other powers. In a match, only the
player's loaded punch plays the loop, and the bolts play for each Thunder strike, quieter with the distance. The game
renders the takes when the match starts, because a render takes up to 50 ms.

**Rejected:**

- The full phase set of the research (start, thunder boom, fizzle, EMP cancel) and its versions T1–T5 and A1–A4. The
  dev found it too complex and heard no clear difference between the versions.
- A sim change for the phases. The game can find them from `powerTicks` and the `power` event.

**Look at it again when:** the next power gets its sounds, or the bolts mask other sounds in a match.

## D071 — Each power has one loop and at most one strike layer, with one shared player

2026-12-22 · Proposed

**Why:** the dev asked for the same simple set as Thunder (D070) for the other 5 powers. Each power has one loop while
it is loaded, charged or active. Most powers also have one layer on top of the normal crash of a strike. `PowerSound`
plays any `PowerRecipe`, and Thunder is now one recipe too. A recipe can have a second layer with the
distance: the crunch of Nomad and the backfire of Bully (D088, D089). The recipes come from `specs/sound-research.md`:

- EMP (Default): a 0.4 s digital charge (stepped blips, a rising sine), then a clean thump, an outward noise sweep and
  power-down blips. The pulse is not a hit, so it has no crash.
- Cryo (Frost): a quiet, subtle loop of cold airflow, a few ice cracks and creaks. A punch plays only the normal
  crash and stops the loop, although the power stays active.
- Drain (Dracula): a heartbeat from 80 to 130 BPM, a breathing growl and bat wings, then a bite, a suction pull and a
  heal swell.
- Toxic: a deep, quiet loop of thick bubbles, a boil and an acid sizzle. A punch plays only the normal crash.
- Stampede (Mammoth): the research has nothing. The dev chose a herd: a gallop of hoof stomps with snorts, then a
  deep boom, a rumble and dirt debris. Drive makes the strike loud at the same peak, and `strikeDb` (+6 dB) into the
  limiter makes it louder again.

The loops start loud and grow only some 3 dB, because the engine hides a quiet start (the Thunder playtest). The
garage bench follows the selected truck. The time of each loop comes from the sim (`activeSecondsOf`). The match and
the bench read one table, `POWER_SOUNDS` in `src/game/power-sounds.ts`. In the match, only the power of the player has
a loop, and each power in the match has its strike layer. Only a layer ducks the engine.

**Rejected:** the phases and versions of the research, as in D070.

**Look at it again when:** the dev plays the powers in the arena.

## D072 — The ground selects its own tones, and the arena has environment colors that the trucks do not get

2026-12-22 · Accepted

**Why:** the textures of the floor repeated, and the light and the nearest-color step moved their tones to other ramps
(yellow sand, teal asphalt). The research is in `specs/arena-art-research.md`. The dev approved this exception to D041
for the ground only.

- `ground.frag` calculates each pixel of the ground from its place in the world, so no texture repeats. Each arena has a
  look (`dirt`, `asphalt`, `scrap`). The pixel is a tone of a ramp, and the light and the rain move it along this ramp.
- Each palette has `environment` ramps for the ground, the arena and the props. `PalettePass` has two lookups: trucks get
  only `ramps`, and all other surfaces get both. Each palette color keeps its own cell, so an exact color stays exact.
- `arena-overrides.json` has the changes of an arena to a weather, so the rain of the Stadium is brown and not cyan.
- Landmarks stand only behind the two far walls. The near sides stay low, because the camera looks over them.

**Cost:** two colors must not be in the same cell of the lookup. `palette-lookup.test.ts` finds this.

**Rejected:** larger textures, because they also repeat and the light still changes their ramp. A third lookup only for
the ground, because the pinned colors make it unnecessary. Props inside the arena, because trucks would go through them.

**Look at it again when:** a new arena needs a new look, or the dev wants obstacles that a truck can hit (step 12 of the
research).

## D073 — The arenas have obstacles that a truck can hit, move and crush

2026-12-22 · Proposed

**Why:** the dev wanted ramps with more character and more creative obstacles. The dev approved the two steps (look, then
new obstacles). The dev did not confirm the values and the places.

- `look` in the arena data selects the art of a ramp or a block. The colliders stay simple wedges and boxes.
- **Movable obstacles** (`movables` in the arena data): cars, barrels, tires and shopping carts. They are Rapier bodies
  with a state in `SimState.movables`. A truck that stands on a car crushes it for the rest of the match. The wheel rays
  do not see the light objects, so a truck pushes them away and does not climb them.
- **Crusher** (Junkyard): the height of the plate is a function of the match time, so it has no state. It has no
  collider, because a plate that pushes a truck into the floor breaks the physics. It gives damage one time per period.
- **Half-pipe** (Junkyard): the sim and the renderer use the same cross-section (`src/lib/half-pipe.ts`). It has banks
  outside, because a truck that went over a vertical edge hung on it.
- A hit on an obstacle uses the event `wallHit` with 0 damage, so `SimEvent` and `InputCommand` have no change.
- The version of the game state is 2. An older saved match does not load. The golden hash and the bot match hash changed.

**Rejected:** a gap of 3 m or 5 m in the container bridge, because trucks got stuck in it. The crusher, the pipe and the
bridge in the open field, because the narrow lanes behind them trapped the bots. Movable objects within 30 m of the
Junkyard center: the bots had a winner in 67 of 80 matches with them and in 72 of 80 without them (a small sample).

**Look at it again when:** the dev plays the arenas, or Phase 8 sends the movables on the network.

## D074 — The arenas are larger

2026-12-22 · Proposed

**Why:** the dev asked for arenas that are a bit larger. The dev did not confirm the exact sizes. They replace the sizes of
the arenas in the earlier decisions.

| Arena    | Before                   | Now                      |
| -------- | ------------------------ | ------------------------ |
| Junkyard | 100×100 m                | 120×120 m                |
| Parking  | 120×80 m                 | 141.6×88.9 m             |
| Stadium  | radius 70 m, valley 25 m | radius 84 m, valley 30 m |

- The obstacles, spawns and pads move outward by the same share. The obstacles keep their size.
- The Parking grows in steps of its bays: 4 more bays along X, and a single row of bays at each long wall.

**Look at it again when:** the dev plays the arenas and the matches feel slow or empty.

## D075 — Hades sets trucks on fire, and the fire spreads

2026-12-22 · Accepted

**Why:** no other power goes from truck to truck without its owner. The dev approved the plan and the new `PowerId`
`ignite`, which is also in the `power` event. The code comes in phases, and the dev checks each phase.

- A telegraph of 0.4 s, then 5 s in which each punch of at least 20 damage ignites the target. The cooldown is 14 s.
- The fire burns for 5 s and takes 9% of the maximum HP in total, the same as one Venom Strike stack. It has no stacks. A
  new punch only moves the end of the fire to 5 s from then.
- A hit between a burning truck and a different truck gives the fire to the second truck, for the time that remains. It
  does not spread below 1 s, and never to the Hades that owns the fire.
- A repair, a freeze or the time ends the fire. An EMP ends the power, but not the fires. A shield halves the damage.
- Hades gets the side pipes that bend up (idea 4 of "Truck Detail Ideas"). The pipes of Mammoth are horizontal.

**Rejected:** a burn of 7.5% of the maximum HP. The dev selected 9%.

**Look at it again when:** the dev plays Hades, or `balance.test.ts` shows that it wins too much.

## D076 — Frost is a clear ice shark, Mammoth moves in Stampede, and the snowflake icons are gone

2026-12-22 · Accepted

**Why:** the dev asked for these looks. The paint must show the power and the state of a truck, without more icons.

- Frost gets a pale blue back, white lower sides, a dark mouth with thick teeth and a faceted fin. It stays paler than
  Thunder. The gills, the fin and the mouth show Cryo Mode.
- Mammoth has one dim ground ring while idle, so that the bright circle shows the power.
- The Mammoth trunk, tusks, ridge and eyes are separate meshes (`MammothRig`). They read only the power ticks and the
  `power` event, so the sim and the golden hash do not change.
- A frozen truck shows only its ice-white paint, and a chilled or slowed truck shows only its pale paint. The icons for
  stun and lock stay (D084 removes the stun icon).

**Rejected:** a medium light blue back for Frost. The dev selected the very pale one.

**Look at it again when:** a player does not see that a truck is frozen or chilled.

## D077 — Dracula and Toxic are removed

2026-12-22 · Accepted

**Why:** the dev decided that these two trucks do not fit the game. Five types stay: Thunder, Cyberpunk, Frost, Mammoth
and Hades.

- `PowerId` and the `power` event lose the ids `drain` and `toxic`. The poison state and the rule that poison stops a heal
  are gone, so a repair pad always heals. The dev approved the new hash of the bot match. The golden hash did not change.
- The looks, the sounds, the effects and the tuning of both trucks are deleted. One commit removes them, so git can
  restore them.
- The `toxic` ramp is gone. `teal` stays for the obstacles, `blood` for Hades and the obstacles, `bone` for Mammoth, and
  `hazard` for Mammoth and Hades. One file for each type (D059) and the shared power timer (D061) stay.

## D078 — Junkburner with Full Send replaces Cyberpunk and the EMP

2026-12-22 · Accepted

**Why:** the dev gave the brief. Cyberpunk had no damage power and won least. Junkburner uses the speed itself as the
power, which is the core of a derby.

- The type `default` is now `junkburner`. It keeps the mass, the engine and the handling of Cyberpunk, so the power is the
  only gameplay change.
- `PowerId` gets `fullSend` in place of `emp`. The power lock, its HUD text and its icon are gone. `launchX` and `launchZ`
  replace `powerLockTicks` in the truck state.
- The brief approved a new hash of the bot match, because its trucks and powers are different. The golden hash did not change.
- `stopCooldownSeconds` is a separate value, so the dev can tune the cooldown of a stopped charge.
- The scorch lines use a second `TireTracks` pool. They are only a picture, and the sim does not know them.

**Look at it again when:** Full Send feels like the boost, wins more than 24% of the matches, or turns the truck over.

## D079 — Full Send sounds like a larger nitro, and Junkburner has no ground symbol

2026-12-22 · Accepted

**Why:** the dev did not like the turbine sound of the charge, and the neon arrow on the ground looked wrong for a scrap
truck.

- The launch and the charge come from the nitro layers, so the two sounds are clearly related. They are files, because the
  nitro layers are files too. We rejected a new synthetic sound, because it can miss the character of the nitro.
- The nozzle and the tilt of the body show the charge. The glow around the truck is gone too, because it was the rest of
  the neon look. The beams of the lamps stay.

## D080 — Bunker with Brace is the defense type

2026-12-22 · Replaced by D088

**Why:** the dev gave the brief for "Bastion". No type had a defense, and a reward for a good reaction is new in the game.

- The name is Bunker, because Bastion is a known game character. Other candidates: Rampart, Holdfast.
- Brace takes 60% off the ram damage and gives 30% of the blocked damage back. A telegraph of 0.3 s has no protection.
- Only ram hits count. A crush, a wall, the crusher and fire go past the plates. They are the counters, with the wait.
- With a shield, only the stronger protection counts. The two never multiply, so the truck is never immune.
- The returned damage is not a hit. It starts no power, it does not come back a second time, and it leaves 1 HP or more.
- A blocked punch keeps its knockback and its status, so Thunder, Frost, Mammoth and Hades still work against Bunker.
- `PowerId` gets `brace`. The `power` event has no new field.

**Look at it again when:** Bunker wins more than 24% of the bot matches, or a match with two of them is slow.

## D081 — Hornet with Sting is the hit-and-run type

2026-12-22 · Replaced by D086

**Why:** the dev gave the brief for "Hornet". It rewards the angle of an attack, and no other power does that.

- The name is Hornet. The dev selected it, although car makers used it for real cars. The look has no insect parts.
- Sting makes one punch into the side or the rear 50% stronger, and it fills the boost for the escape.
- A front hit is a normal punch, but it uses the power. Thus, a bad angle has a price. A hit below 20 damage does not use it.
- The bonus comes before the shield and Brace, so both reduce it. A crush gets no bonus.
- The player sees an arc on the ground around each enemy while Sting is loaded. The gap of the arc is the safe front.
- `PowerId` gets `sting`. The `power` event has no new field.

**Look at it again when:** Hornet wins more than 24% of the bot matches, or one Sting takes more than 45% of the HP.

## D082 — A paint color can be a dark share of a ramp color

2026-12-22 · Proposed

**Why:** the light made the concrete of Bunker white, and pure `volt` on the full body of Hornet glowed as neon.

- A legend entry has an optional `brightness`, and `dim` in `paint-map.ts` does the same for the geometry. The palette pass
  still maps each pixel to the palette (D041).
- We rejected `bone` for the concrete. It looked cream in the light and brown in the shadow.
- We rejected a new gray ramp, because it adds colors to all three palettes.

## D083 — The ground symbols of the trucks are hidden

2026-12-22 · Accepted

**Why:** the circles were always on, had no meaning for the player, and looked like the pads of the power-ups.

- `SHOW_SYMBOLS` in `src/render/ground-light.ts` is off for all types, in the garage and in the match. The boost wave and
  the glow around the truck are hidden too.
- The same switch hides the crackling hex ring around a truck with an active power, and the release rings of the powers
  (`power-view.ts`). Only the shock ring of Thunder stays, because it shows the area of the strike.
- The beams of the lamps stay. The side arc of the first Sting is removed (D086).
- We did not remove the code, because the dev wants to find a use for the symbols later.
- This hides the symbols of D033 and of the later truck decisions.

**Look at it again when:** an event needs a mark on the ground, for example a loaded power.

## D084 — No status icons above the trucks

2026-12-22 · Accepted

**Why:** the bolts around a stunned truck and the flames on a burning truck already show the state. The icons repeated it.

- The blinking bolt icon of the stun and the orange flame icon of Ignite are removed from `power-view.ts`.
- The small bolts, the flames, the embers and the strike of Thunder stay.
- This replaces the rule of D076 that the stun icon stays.

**Look at it again when:** a player does not see that a truck is stunned or burns.

## D085 — A hit throws yellow sparks and metal scraps

2026-12-22 · Accepted

**Why:** the dev saw pink and purple balls at a hit. The fire used `magenta`, the panels used `violet`, and all pieces were
cubes in a tidy curve.

- `WreckFire` has three shapes. A spark is a thin line along its path. A plate tumbles, then it lies flat on the floor. A
  block is still a cube, for the powers and the fire.
- Sparks go from yellow to orange. Scraps go from steel to rust.
- A strong hit throws no fire blocks now. Only an elimination and a wreck show fire, and this fire is yellow and orange.
- The directions of a burst use `Math.random`, because the even spread made a curve. This is only in the render.

**Look at it again when:** the dev plays a match and judges the number and the size of the pieces.

## D086 — Sidestep replaces Sting on Hornet

2026-12-23 · Replaced by D087

**Why:** the dev gave the brief. Sidestep rewards the timing of the player, and no other power avoids a hit.

- The truck slides 4 m sideways in 0.25 s. It is a real slide and not a teleport, so walls and trucks stop it.
- A hit, a stun or a freeze ends the slide. The end of the slide removes only the slide speed, so the knockback stays.
- The damage rules stay normal, and the cooldown starts at the press.
- The tires have no side grip and the drift assist is off in the slide. Without this, the tires brake the slide.
- The trigger of the bots is 12 m or 0.6 s before contact. With 12 m only, a fast attacker arrives before the reaction time
  and the slide are over.
- The reaction time of a bot is only the observation delay. A second delay would add to it.
- `PowerId` gets `sidestep` instead of `sting`. The `power` event has no new field. `BOT_MATCH_HASH` changed one time, and
  `GOLDEN_HASH` did not change.
- 300 bot matches with one truck of each type: Bunker won 52, Thunder 50, Mammoth 46, Hades 38, Junkburner 33, Frost 31 and
  Hornet 31. 19 matches had no winner. No type is above 24%.
- In 608 of 1397 slides (44%), the attacker did not hit Hornet in the next second.

**Look at it again when:** Hornet wins more than 24% of the bot matches, or the dev feels that the slide avoids too much.

## D087 — Sting is a short dash to the front

2026-12-23 · Accepted

**Why:** the dev gave the brief. The sideways movement of Sidestep felt wrong. A dash to the front helps to escape a hit and
to land a stronger one.

- The dash adds 18 m/s in 0.1 s, with a limit of 50 m/s. It has no warning time. Above the usual top speed, the truck loses
  10 m/s each second. The cooldown is 5 s, from the press.
- The brief had 10 m/s, 42 m/s and 6 s. The dev played it and asked two times for more. At top speed, the first values gave
  only 7 m/s, and with boost they gave nothing.
- The brief also asked for a weaker dash than Full Send of Junkburner (16 m/s, 48 m/s, 12 s). This is not true now. Full Send
  still pushes for a longer time.
- The first punch in 1 s after the press does 30% more damage, from each side. A punch below 20 damage does not use the bonus,
  and a crush gets no bonus.
- The dash is a push in the physics, so walls and trucks stop it. A hit, a wall, a stun or a freeze ends it.
- The front goes up 8° (render only), and the camera of the player makes the same short zoom kick as for Full Send.
- Hornet looks like a sports car now: a teardrop roof, an engine cover with slats, a wide grille, a tall diffuser and one flat
  exhaust pipe in the center. The roof lamps, the tube frame and the air tanks are removed. It has no headlights.
- Later the dev asked for a leaner form with wider sides, and gave a picture of a sports car. The cabin and the engine cover are
  lower and narrower, and round fenders stand over the wheels.

**Rejected:** headlights on the hood. The dev tried four versions, and they were too long or looked like eyes.

**Look at it again when:** the bots get their rules for Sting and 300 bot matches show the wins, or Junkburner feels weak
next to Hornet.

## D088 — Nomad with Hidden Spikes replaces Bunker

2026-12-23 · Accepted

**Why:** the dev found Bunker boring. Nomad keeps the role of defense, but the effect is clear: the attacker takes the damage.

- At the press, the spikes come out and push all trucks within 7 m away at 8 m/s, without damage. There is no warning. The dev
  asked for the instant push, because the start of the power had no visible effect on the other trucks.
- Then the spikes are out for 3 s. A ram or a crush gives its full damage to the attacker, and Nomad takes
  nothing. The limit is 25% of the maximum HP of the attacker for each hit.
- The returned damage can destroy a truck, and Nomad gets the credit. This is different from Brace, which left 1 HP.
- Nomad also takes no damage from its own hits with the spikes out. With two Nomad trucks, nothing goes back.
- The knockback and the status of a punch stay, so Thunder, Frost, Mammoth and Hades still work. Walls and fire are not returned.
- The truck was a green cactus with the name "Cactus" and the power name "Spikes Out". The dev replaced this look with a desert
  raider. The id `spikes` of the power did not change.
- The dev gave pictures for the new parts: a front bumper with four blades, two flags, double rear tires and side pipes that
  go up over the rear wheels. The dev also asked for larger spikes at the front and on the sides.
- The sand is a dark share of `bone` (D082), because the full color is almost white at night. We did not add a ramp.
- A bot uses the spikes when a truck is within 7 m and comes nearer with 3 m/s or more (`guard` in `ai.json`).
- `PowerId` gets `spikes` instead of `brace`. All code of Bunker is removed.
- 300 bot matches with one truck of each type (280 decided): Nomad won 41 (15%). It gave back 158 HP in each match on
  average, and 34 of these hits destroyed the attacker. This was before the push.
- With the push, Nomad won 74 of 283 decided matches (26%). This is above the goal of 24%, so the dev must look at it again.

**Look at it again when:** Nomad wins more than 24% of the bot matches, or players only wait near it.

## D089 — Bully with Plow drives through the other trucks

2026-12-23 · Accepted

**Why:** the dev gave the spec. No other power keeps the speed after a hit.

- After a warning of 0.3 s, Plow is on for 3 s: the mass is 60% higher, the engine force is 2.5 times as high, the top speed is
  38 m/s, and the steering is 50% weaker. A hit does not end it, but a stun or a freeze does.
- The name "Bully" is a working name. The id is `v8-truck`, so a new name changes only `match.json`.
- The boost does not work in Plow and uses no nitro, because the top speed is fixed.
- The chassis has `restitution` 0. With the usual 0.2, Bully kept 58.8% of its speed after a side hit, and the spec asks for 60%.
- The look is an old muscle coupe in black and red. The dev gave pictures of such a car, and this replaces the rule "no black
  paint" and "no Dodge Charger shape" of the spec. We still use no brand and no logo.
- The chrome engine, the red tail band and the low roof separate it from Hades, which is also dark and red.
- `PowerId` gets `plow`. `BOT_MATCH_HASH` changed one time for D088 to D091. `GOLDEN_HASH` did not change.
- The same 300 bot matches: Hornet won 50 (18%), Nomad 41, Mammoth 38, Hades 35, Bully 32 (11%), Thunder 30, Frost 29 and
  Junkburner 25 (9%). No type is above 24%. One use of Plow hit 0.8 trucks on average, and 34% of the uses hit nothing.

**Look at it again when:** one Plow hit feels unfair (the largest one in the matches had 1300 damage), or the name changes.

## D090 — Shatter: Frost breaks the ice of its own freeze

2026-12-23 · Accepted

**Why:** the dev gave the brief. A freeze had no clear reward, and now the next ram of Frost is the reward.

- The first ram by Frost on a truck that it froze does 40% more damage and ends the freeze at once. The value is
  `cryo.shatterBonus` in `frost.json`, and the debug panel shows it.
- Only the Frost that made the freeze gets the bonus. The new state `frozenBy` keeps its id.
- The ram must do at least `cryo.minDamage` (20), the same limit as for a Cryo punch. A light contact does not end the freeze.
- The punch that freezes a truck gets no bonus. A crush (Frost lands on the roof) does not break the ice.
- The immunity to a new freeze (4 s) stays. In Cryo Mode, the ram also chills the target again.
- Look: 14 flat pieces of ice fly in the direction of the hit (`powerParticles.ice` in `render.json`). They have no glow.
- Sound: a low, loud ice crack on top of the crash. `SimEvent` has no change: the game finds a Shatter from the `hit` event
  and the state of the target before the tick.
- Frost also gets a side fin between the wheels on each side, because the dev asked for side fins.
- 300 bot matches before and after (283 and 284 decided), as wins: Nomad 74 and 74, Hades 38 and 37, Bully 34 and 36,
  Mammoth 33 and 32, Thunder 28 and 28, Hornet 26 and 27, Frost 26 and 25, Junkburner 24 and 25.
- These differences are noise. Bots freeze a truck only 0.5 times in each match, and they hit a frozen truck only 15 times
  in 300 matches.
- `GOLDEN_HASH` did not change. `BOT_MATCH_HASH` changed, and the dev approved the new value.

**Look at it again when:** the bots learn to ram a frozen truck, or the bonus feels too strong for a player.

## D091 — Nomad gets a longer cooldown

2026-12-23 · Accepted

**Why:** Nomad won 26% of the bot matches after it got the push (D088), and the goal is 24% or less. The dev asked for a small
nerf.

- The cooldown of Hidden Spikes is 17 s (was 14 s), and it starts when the spikes go in. The shortest time
  between two uses goes from 17 s to 20 s, so Nomad has the push and the protection up to 15% less often.
- The push (7 m, 8 m/s), the 3 s of protection and the return limit of 25% stay, because the dev asked for this effect.
- No bot matches ran after this change, so the new share is not known. The numbers are in `specs/win-rate.md`.

**Rejected:** a weaker push, because the dev asked for a clear one. Less HP or mass, because the power is the cause.

**Look at it again when:** the next batch of bot matches shows the new share of Nomad.

## D092 — Demolisher with Wrecking Ball

2026-12-23 · Accepted

**Why:** the dev gave the spec. No other power hits all near trucks for a longer time, and a crane gives a new form.

- After a warning of 0.4 s, the ball makes two turns in 2 s, 4.2 m from the truck. It hits each truck one time in each turn, for 6%
  of the maximum HP, and pushes it with 5 m/s along the path of the ball. The cooldown is 14 s, or 7 s after a stop in the warning.
- `wrecking-ball.ts` calculates the ball from `powerTicks`. The ball is not a physics body, so it costs almost nothing.
- `SimEvent` gets `powerHit`, because a hit of the ball is not a ram. `PowerId` gets `wreckingBall`. The dev approved both.
- `TruckState` gets `ballTurns`, so the version of the game state is 4.
- (Replaced by D113.) The green is the light `acid` at 50%. The palette pass still shows the light `acid` on surfaces in full light.
- There is no ground symbol and no red warning ring (D083). The arm that goes up is the warning.
- The game has more types than spawn points. The types of the bots thus turn with the seed. Before this, the ninth type never was a bot.
- The dev found the first look boring and the first sounds not realistic. The truck is now a construction pickup, and the ball has spikes.
  The spikes are only visual. The two beacons and the cones are amber, which is not in the color list of the spec.
- The sounds of steel are sums of damped modes at random frequencies (`strikeSteel`). A comb filter and a saw tone gave the synthetic
  sound of the first version. The dev did not confirm the new sounds and the new look yet.
- In 300 bot matches with one truck of each type (279 decided), Nomad won 58 (21%), Mammoth 35, Hornet 34, Frost 33, Demolisher
  33 (12%), Junkburner 29, Bully 27, Thunder 17 and Hades 13 (5%). One use hit 1.3 times on average, and 32% of the uses hit nothing.
- `GOLDEN_HASH` did not change. `BOT_MATCH_HASH` changed one time for Demolisher and Gladiator together (D094).

**Rejected:** a physics body on a chain, because it costs more and its path is less clear to the player.

**Look at it again when:** the dev plays with the truck, or Demolisher wins more than 24% of the bot matches.

## D093 — Blades, the power of Gladiator

2026-12-23 · Accepted

**Why:** the dev gave the spec. The power hits a truck without a crash, so the player drives past the target.

- After a warning of 0.3 s, one box on each side is out for 4 s. It is 2.4 m long and goes 1.2 m out. Each truck in it loses 5% of
  its maximum HP, one time each second and 3 times at most. The cooldown is 14 s, or 7 s after a stop in the warning.
- The reach starts at the outer side of the tires, not at the collision shell, and the target counts with its tires. The tires go
  0.7 m out from the shell, so a reach from the shell would hit almost nothing.
- The box is only an overlap check (`blades.ts`). It has no collider, pushes nobody, and goes through walls.
- A cut is a `powerHit`, not a `hit`. Thus it starts no power, and the spikes of Nomad do not return it.
- `TruckState` gets `bladeCuts` and `bladeNext`, so the version of the game state is 5.

**Rejected:** a ground symbol, because no truck shows one (D083).

**Look at it again when:** the dev plays the power.

## D094 — Gladiator, the truck with Blades

2026-12-23 · Accepted

**Why:** the dev gave the spec and asked for the full truck: the bots, the look, the power look and the sounds.

- The bots have a new rule. While the blades are out, they aim beside the target and do not ram it.
- The side distance is 4.2 m, not the 3 m of the spec. Two trucks touch with their tires at 3.65 m. In 90 matches for each value,
  4.2 m gave 1.93 cuts for each use and 3 m gave 1.68.
- In 300 bot matches with one truck of each of the 10 types (279 decided), Nomad won 52 (19%), Mammoth 30, Hornet 29, Hades 28,
  Junkburner 27, Gladiator 25 (9%), Bully 25, Demolisher 23, Thunder 20 and Frost 20. One use of Blades gave 1.77 cuts, and 26% of the
  uses cut nothing.
- The dev found the first tires boring and the truck too similar to Nomad. It now has bronze chariot rims in thick
  tires, one narrow curved blade with a long rear point on each side, and a small front wedge without spikes.
- The dev then gave pictures of a rusty hot rod for the full form: a round coupe cabin at the rear, a sloped tail with curved bars and a
  long open engine. We use only the general form, without the gun, the skulls and the hand of the picture.
- The full-width tread blocks looked like Mammoth. The tread now has two staggered rows with a groove.
- Only the look changed, not the hit boxes, the handling or the hashes.
- A cut has no hitstop and no camera shake, because it is small and occurs often.
- The dev approved one new `BOT_MATCH_HASH` for Demolisher and Gladiator. `GOLDEN_HASH` did not change.

**Rejected:** a large front plow with spikes and tires with V bars, because Nomad looks like that. Wide straight blades and blades with five spikes, because the
dev found them strange. A third pair of wheels, because the dev tried it and did not like it. A copy of a real car or a film car. The spec permits no emblem, skull or mark.

**Look at it again when:** the dev plays with the truck, or Gladiator wins more than 20% or less than 5% of the bot matches.

## D095 — Strikes with stars and graffiti callouts

2026-12-23 · Accepted

**Why:** the dev gave the spec (`specs/Strike callouts.html`) and said that it has priority over the roadmap.

- There are 12 strikes with 1 to 3 stars. A KO gives 3 stars and a crown, not the 4 stars of the old roadmap. "Blast out" is Splat.
- The stars come from the share of the maximum HP of the target (4%, 10%, 20%), because the player can change the HP.
- `StrikeTracker` (`src/game/`) reads the state and the events after each step. `SimEvent`, `InputCommand` and the hashes did not change.
- The callout has its own canvas over the scene. In the pipeline, the outlines, the bloom and the weather would change the paint.
- The main color of the paint is orange (`hazard`), and red (`blood`) for 3 stars, with violet shadows. The dev did not like the pink
  of `magenta`, and found red too strong for the lower levels.
- The callout is in the bottom left corner at 70% of the size in the spec, because the dev did not want it in the center. It is above
  the map and the speedometer, so it does not cover them.
- The callout stays longer than in the spec, because it does not hide the fight in the corner.
- The three fonts have the SIL Open Font License 1.1. The asset rule permits only CC0, MIT and royalty-free. The dev approved this exception.
- A cut of Blades shows a callout, but it has no shake and no hitstop (D094).

**Rejected:** fixed damage values for the stars, because they have no meaning with a different HP. A new `SimEvent`, because the strikes
are only presentation.

**Look at it again when:** the dev plays with the strikes.

## D096 — Painted bars at the bottom right, without a KO counter

2026-12-23 · Accepted

**Why:** the dev asked for a more pixelated and artistic look of the HP, nitro and power bars, and for no KO counter.

- `PaintBar` draws the three bars as slanted paint with an ink outline, a block shadow and an icon, like the callouts (D095).
- Changed on 2026-12-24 (Proposed), because the dev asked for it: the HP has one column with a thick bar (13 cells). The nitro
  and the power have a second column with thin bars (3 cells) that are shorter than the HP bar. On a touch screen, the bars are
  at the top right, because the wider group covers the speedometer on a low screen if it stays in the center.
- The bars and the texts use one grid of 3 CSS pixels. Low HP and an empty nitro bar are red, and a ready power is yellow.
- The dev moved them from the top left to the bottom right.
- The results still show the KOs of each truck.

**Look at it again when:** the map and the speedometer get a new look.

## D097 — One audio context for the page, sound settings, and a pause

2026-12-23 · Accepted

**Why:** the music needs a context that lives longer than a match, a volume of its own, and a pause.

- `Mixer` has the only `AudioContext`. Before, each match created one and closed it. Each match now has its own bus.
- A pause makes the bus of the match silent. It does not suspend the context, because the music must continue in a pause.
- There are two volumes, music and effects, and one mute for everything. Both have a slider.
- A pause calls no `sim.step`. Thus `InputCommand`, the replay and the hashes do not change.
- The keys of the truck do nothing in a pause, so that the keyboard can control the menu.

**Rejected:** a separate context for the music, because one gain could then not mute everything. More sliders (engine,
announcer), because nobody needs them yet.

**Look at it again when:** the online mode starts, because Esc cannot stop a match with other players.

## D098 — A CC0 metal track for the arena music

2026-12-23 · Accepted

**Why:** the dev asked for music from `specs/music.md`, and then approved this track.

- "Boss Battle #9 [Metal]" by nene has an opening and a loop, so it needs no edit of the music.
- It has no stems. Thus the intensity of the match changes the brightness and the volume, not the instruments.
- The sim does not know the music.

**Rejected:** original music from a script, with four layers. The dev heard it and found it too artificial.

**Look at it again when:** the dev finds a better track or one with stems.

## D099 — A second track for the menu, and the arena track starts with the countdown

2026-12-23 · Accepted

**Why:** the dev asked for a different track in the menu, and for arena music from the start of the match.

- "Funked Up" by Joth is CC0 and loops without an edit. Its author describes it as music for a garage before a race.
- The slow funk (87 BPM) is a clear contrast to the metal of the arena.

**Alternatives:** "Unchained Destiny [Rock]" by nene and "Rock Theme 3" by Umplix. Both are CC0.

## D100 — Each truck type has its own engine and nitro

2026-12-23 · Accepted

**Why:** all trucks had the same engine and nitro. The dev compared the versions of `specs/truck-voices-lab/` in the garage,
and selected one engine and one nitro for each type.

- The values are in `src/data/truck-voices.json`. Only the player truck plays them, as in D069.
- The trims give all engines the same loudness, and all nitros the same loudness.
- The rpm range is part of the engine. It changes only the sound, not the sim.
- The garage has a `Test` button. It shows and plays the drive, the nitro and the power without the sim.

**Replaces:** "Big block" and "burner" of D069 as the sounds of all types. Junkburner keeps "burner".

**Alternatives:** a real sim in the garage test. It gives body tilt and targets, but it needs an arena and more code.

**Look at it again when:** a truck is too loud or too quiet in a match.

## D101 — Arena traps: a fire pit and spike walls, with credit for the push

2026-12-23 · Accepted

**Why:** the dev wants arenas where a push is as important as the damage, and approved the recommended design for all arenas.

- **Fire pit:** a truck inside loses 8% of its maximum HP per second. After it leaves, it burns for 2 s at 4% per second. The
  burn starts again, but it never adds. The pit has no collider.
- **Spike wall:** 2.5% of the maximum HP for each m/s above 4 m/s into the wall, 20% at most, one time per 1.5 s. This is
  in addition to the usual wall damage.
- **Credit:** the last truck that rammed the victim in the last 4 s gets the damage and the KO.
- The new `SimEvent` is `trapHit`. The game state has version 6, and `BOT_MATCH_HASH` is new. The golden hash did not change.
- **Placement:** the Junkyard has one pit and one spike wall. The Stadium has two pits on the slope of the valley, and no spikes,
  because its bank is a ramp. The Parking has two spike walls and no pit. The spikes are only on the far walls (-X and -Z),
  because the camera sees them there.
- The bots avoid the pits. D103 adds the rule that they push a truck into a trap.

**Rejected:** burn damage that adds up, and spikes without a limit. One error must not eliminate a truck.

**Look at it again when:** the dev plays the arenas, or the explosive barrels start.

## D102 — Power values and bot styles for the balance of 10 trucks

2026-12-23 · Proposed

**Why:** in 300 bot matches, Nomad won 16% and Thunder won 5%. The dev wants all trucks balanced, without a change of the driving,
the effects or the sounds. Thus, only power values changed.

| Truck      | Value    | Before | Now   |
| ---------- | -------- | ------ | ----- |
| Thunder    | Cooldown | 14 s   | 10 s  |
| Thunder    | Stun     | 1 s    | 1.5 s |
| Junkburner | Cooldown | 12 s   | 10 s  |
| Frost      | Cooldown | 18 s   | 16 s  |
| Hornet     | Cooldown | 5 s    | 6 s   |
| Nomad      | Cooldown | 17 s   | 19 s  |
| Demolisher | Cooldown | 14 s   | 15 s  |

- Bully, Hornet, Demolisher and Gladiator have a bot style ([bot-ai.md](./game/bot-ai.md#implementation)). A style changes only the bots.
- On new seeds, each type won between 7% and 14% (`specs/win-rate.md`).
- `BOT_MATCH_HASH` is new. `GOLDEN_HASH` did not change.

**Replaces:** the cooldown of Nomad in D091.

**Rejected:**

- A lower speed for Nomad or a stronger engine for Thunder. It changes how the truck feels.
- A Thunder bot that looks for groups. It hit more trucks with each punch, but it won only 5%.
- A Frost bot that attacks its frozen target at once. It did not hit more frozen trucks. The first ram pushes the target away, and
  the freeze of 1.5 s is too short for a second ram.
- Special rules for the bots of Mammoth, Junkburner, Hades and Nomad. In 300 matches, no rule gave a clear gain in hits or damage.

**Look at it again when:** the dev plays the build, or the traps change the matches.

## D103 — Explosive barrels

2026-12-23 · Accepted

**Why:** the third trap of D101. A barrel makes one place dangerous for a short time, and a ram near it has a second result.

- **Trigger:** a truck that touches the barrel at 5 m/s or more, or another explosion within 5 m. The fuse is 0.5 s, or 0.2 s in
  a chain. The barrel blinks while the fuse burns.
- **Damage:** 20% of the maximum HP within 3 m, then less, to 0% at 7 m. One chain takes 35% at most from one truck. The push is
  8 m/s at most.
- **Credit:** the truck that hit the first barrel. If a truck rammed that truck in the last 4 s, the rammer gets the credit. A
  truck gets no credit for its own damage.
- **Movable:** a barrel is a dynamic body of 60 kg. It does not stop a truck. It rolls away and explodes where it is when the fuse
  ends. It does not come back in the match. The first version was a fixed collider, and the dev asked for this change.
- **Placement:** the Stadium has 3 groups of 2, and the Parking has 4 groups of 2. The Junkyard has none, because it already has a
  crusher, a pit and a spike wall.
- The new `SimEvent` is `explosion`, and `trapHit` has the kind `barrel`. The game state has version 7. The golden hash did not
  change.
- **Look:** red with a yellow band, and a danger stripe on the ground at its first place. The harmless barrels are orange-brown.
- **Bots:** a bot prefers a target that has a trap 5 to 15 m behind it, in line with the bot. The chance is 0% on Easy, 40% on
  Normal and 90% on Hard. Only one bot at a time does this against the player. The bot brakes before a pit and drives around
  barrels. `BOT_MATCH_HASH` is new.

**Rejected:** a barrel as a fixed collider. It stops the truck, and the explosion then has less effect on the game.

**Look at it again when:** the dev plays the Stadium and the Parking.

## D104 — A stronger push for Nomad

2026-12-23 · Accepted

**Why:** the dev played Nomad and wants a harder push with a larger feeling. The numbers are `Proposed` until the dev plays them.

| Value                | Before | After  |
| -------------------- | ------ | ------ |
| Speed of the push    | 8 m/s  | 15 m/s |
| Share of the push up | 25%    | 35%    |
| Radius               | 7 m    | 8 m    |

- The push still gives no damage and has no warning. The cooldown stays 19 s.
- The effects are only presentation: more sand, a white flash on the pushed trucks, and a deeper sound. The camera has the shake,
  the zoom and the hitstop of a large hit, when the player makes the push or gets it.
- In 300 bot matches (287 decided), Nomad won 41 (14.3%). It won 42 (14.6%) before, with the same seeds and
  bots (`specs/win-rate.md`).
- The bots still use the power at 7 m (`guard.maxDistance`), so their target is always in the radius.
- `BOT_MATCH_HASH` changes. `GOLDEN_HASH` does not change from the push.

**Replaces:** the 7 m and 8 m/s of D088 and D091.

**Look at it again when:** the dev plays the build, or a pushed truck often lands in a trap.

## D105 — Movers and much more debris in the arenas

2026-12-23 · Accepted (the values are `Proposed` until the dev plays them)

**Why:** the dev wants more details in all arenas, and dynamic obstacles that a player can use to push an opponent.

| Mover         | Arena             | Push   | Damage per contact |
| ------------- | ----------------- | ------ | ------------------ |
| Wrecking ball | Junkyard          | 16 m/s | 6%                 |
| Shuttle bus   | Parking (2)       | 13 m/s | 4%                 |
| Sweeper       | Stadium, Junkyard | 11 m/s | 2%                 |
| Bumper        | All (8, 4 and 4)  | 15 m/s | 0%                 |

- **Pose:** a function of the match time, like the crusher. A mover has no state and no collider, and it only gives speed.
- **Damage:** only at the first tick of a contact. If a truck rammed the victim in the last 4 s, the rammer gets the credit.
- **Events:** a mover uses the existing `wallHit`. There is no new `SimEvent`.
- **Debris:** railings, lamp posts, cones, signs, boards, bales, fences, pallets and scrap are light bodies. The arenas have 139
  to 159 of them, and the explosive barrels are extra. An explosion throws them.
- **Litter:** 320 to 520 flat scraps in each arena are only presentation (`litter` in `src/data/arena-props/`).
- **Hashes:** the dev approved a new `GOLDEN_HASH` and a new `BOT_MATCH_HASH`.
- **Cost:** a sim step takes 0.3 ms in the Parking and the Junkyard, and 1.8 ms in the Stadium, in Node. Without debris and
  movers, it takes 0.1 to 0.2 ms and 1.6 ms.

**Rejected:** a mover with a moving collider. It presses a truck against a wall, and the physics then explodes.

**Replaces:** the limit of 40 movable bodies in D073.

**Look at it again when:** the dev plays the three arenas, or the frame rate drops on a weak laptop.

## D106 — GitHub Pages hosts the game

2026-12-23 · Accepted

**Why:** the game is a static site, and the dev does not want an account on a different service. The repository is public,
because GitHub Pages is then free.

- `.github/workflows/deploy.yml` publishes each push to `main` at `https://bartstc.github.io/monster-truck-derby/`.
- Only that workflow sets the base path `/monster-truck-derby/`. The dev server and the tests use `/`.
- Asset URLs in the data start with `/assets/`. The code that loads them adds `import.meta.env.BASE_URL`.
- The deploy does not wait for CI, because CI on `main` failed at the time of this decision. A broken version can go live.

**Rejected:** Cloudflare Pages needs no code change, but it needs a new account.

**Look at it again when:** CI on `main` passes. Then make the deploy wait for CI.

## D107 — An eliminated player watches the other trucks

2026-12-23 · Proposed

**Why:** the match continues after the player loses, but the camera stayed on the wreck.

- After 1.5 s, the camera cuts to the attacker, or to the next living truck. The steer keys switch, because a wreck does not
  use them.
- `Spectator` in `src/game/` selects the truck. The sim does not know it, so the hashes do not change.
- The camera, the HUD, the map and the distance of the sounds use the watched truck. The strikes, the results, the music
  and the large-hit effects stay with the player.

**Rejected:** a camera that glides to the next truck, because the arenas are large and the glide shows only ground.

**Look at it again when:** the dev plays it, or Phase 8 adds other players.

## D108 — A gamepad drives the truck and the menus

2026-12-23 · Accepted (the dead zones, the slider repeat and the vibration values are `Proposed` until the dev plays them)

**Why:** the dev wants gamepad support before Phase 8. `InputCommand` already has analog values, so it does not change.

- The keyboard and the gamepad work at the same time. The larger value of each axis wins.
- The game reads the gamepad one time for each frame. A press stays until the next tick.
- Only a gamepad with the `standard` mapping works, because the button numbers of other gamepads are not known.
- The D-pad moves the focus to the nearest control in its direction, so a new menu needs no gamepad code.
- The gamepad vibrates only when the player drives with it. A weaker effect does not stop a stronger one.
- The match pauses when the gamepad in use disconnects.
- The switch of the watched truck (D107) needs half of the stick travel, because an analog value changes in each tick.

**Rejected:** a menu order in the code, because the setup panel has many rows and changes often.

**Look at it again when:** the dev adds a setting for the keys.

## D109 — Touch controls for phones, with a throttle that is always on

2026-12-23 · Replaced by D110

**Why:** the dev wants the game on phones. A thumb that holds a throttle button cannot press the other buttons.

- The throttle is always on, and the Brake button overrides it. A gamepad in use switches the touch controls off, because the
  throttle would work against its brake.
- The steer is analog. It is the distance from the point where the thumb started, so the player does not look for a slider.
- `(pointer: coarse)` selects the touch controls and the HUD at the top. A screen height of 500 px or less selects the small
  menus.
- `TouchControls` in `ui/` writes to `touch-store`, and `game/` reads it in each tick. No component renders for a touch.
- Start asks for the full screen and for the landscape lock. An iPhone possibly supports neither, and the game then stays in
  the page.
- `InputCommand` does not change, so the hashes do not change.

**Rejected:** a throttle button, and a joystick for throttle and steer, because a small error of the thumb changes the speed.

**Look at it again when:** the dev plays it on a phone.

## D110 — The phone has a round stick, a Gas and a Brake pedal, and a title screen

2026-12-24 · Proposed. D111 replaces the round stick and the Drift button

**Why:** the dev played D109 on an iPhone. The automatic throttle was not intuitive, the buttons and the gauges were too large,
the browser bars used much of the screen, and the music did not start.

- The left thumb has a round stick, which starts where the thumb touches. Only its left and right travel steers.
- The right thumb has the Gas and Brake pedals. Brake also reverses. Nitro and Drift also hold the gas, and the thumb can slide
  from one button to another. Thus one thumb is sufficient, which was the reason for the automatic throttle of D109.
- Flip shows only when the truck lies.
- `(pointer: coarse)` selects the touch controls and the smaller gauges at the top. `(max-height: 500px)` selects the small menus.
  Start asks for the full screen and for the landscape lock.
- The touch controls and the gamepad work at the same time, because the touch controls do nothing without a finger.
- The game is a home screen app (`public/manifest.webmanifest`). An iPhone permits the full screen only for a video, so the home
  screen app is the only way to remove the browser bars. The title screen gives a hint, or an Install button if the browser has one.
- There is no service worker, so the app needs a network.
- The title screen waits for a click, a tap or a key, because a browser permits sound only after that. The menu music then starts
  immediately.
- All menus use one pixel button (`src/ui/Button.tsx`).

**Rejected:** a joystick for throttle and steer (D109), and pedals without the slide, because the thumb cannot hold two buttons.

**Look at it again when:** the dev plays it on a phone.

## D111 — Two arrows steer on a phone, and the setup has one page for each choice

2026-12-24 · Proposed

**Why:** the dev played D110 on a phone. The dev prefers two arrows to the stick, does not need the Drift button because there is
a Brake pedal, and found the setup panel too rectangular.

- The two arrows are one control. A touch next to the middle steers a little (`steerMin` in `touch.json`), and a touch farther out
  steers fully (`steerFullAt`). The thumb can slide from one side to the other. The dev selected this mix of the stick and the arrows.
- The driving controls prevent the default action of each touch, because iOS zoomed after fast taps.
- The setup is a list with the current values. A click on a row opens its page. A choice closes the page, but the page of the
  trucks stays open, because it shows the power and the stats of each truck.
- The menu has three columns. The truck, its name and the title have two, the list has the third, with Start below it. Start is in
  the same row as the two arrows below the truck.
- The power button is in the middle above the steer arrows, and it has the size of the nitro button. The nitro button has the width of the gas pedal below it, because the two belong
  together.
- The title screen has the truck in the center. After the first input, the truck goes to its place in the menu.
- On a touch screen, the strike callouts are above the steer arrows, because the map and the gauges are at the top.
- The garage test shows a hint that a drag turns the truck.
- Two arrows below the truck select the previous or the next truck without a page.
- Two fingers turn the truck of the garage: by their angle, or when both move to the side. A finger on a button does not count.
- All buttons and panels use one shape with round pixel corners (`shape` in `src/ui/Button.module.css`).

**Rejected:** arrows that always give the full steer (the first version of this decision), because small corrections are difficult,
and a setting with both controls, because we must maintain two.

**Look at it again when:** the dev plays it on a phone.

## D112 — Arrows around the truck point to the nearest trucks

2026-12-24 · Proposed

**Why:** the dev could not see on a phone where to go. The map shows it, but the player must look away from the truck to read it.

- An arrow shows on a ring around the watched truck for each of the 3 nearest trucks, if that truck is not on the screen. The
  nearest one has the large arrow. A wreck has no arrow. The values are in `pointers.json`.
- The arrows show on the phone and on the computer.
- `TruckPointers` draws them on a canvas over the scene in each frame, as `StrikePaint` does. The React HUD has only 10 Hz.
- The map is 40% larger on a phone.

**Rejected:** arrows at the edges of the screen, which the design planned, because a phone has the map, the gauges and the thumbs
there. Only a larger map, because it does not show the direction next to the truck.

**Look at it again when:** the dev plays with the arrows.

## D113 — Demolisher is a heavy demolition pickup

2026-12-25 · Proposed

**Why:** the dev wanted a cooler truck that is still a construction pickup. The bright green, the white areas and the round fenders of
D092 looked like a toy.

- A dozer blade, a brow over narrow lamps, a roll cage, flat bolted fenders and two vertical exhaust pipes replace the old parts.
- The crane arm is a lattice with a narrow boom. In the power, the boom slides 1.5 m out and holds the ball on a thin rope. The chain
  and the wide trail are gone, because the dev found them artificial and too massive.
- The truck shakes less in the power: a lean of 1.5° (not 5°), a small shake at the end, and a camera shake of 0.2 (not 0.5) at a hit.
- The cones and the toolbox are gone, so the crane is easier to see.
- The green is the light `acid` at 27%, not 50%. The amber paint is the light `hazard` at 70%, so that it does not glow.
- Only the look changed, not the hit boxes, the handling or the hashes.

**Rejected:** construction yellow, because Hornet is yellow.

**Look at it again when:** the dev plays with the truck.

## D114 — Each truck has a marker color, and the menu starts with the last truck

2026-12-25 · Proposed

**Why:** all bots had the same color on the map and on the arrows of D112, so the player could not know which truck is where. The
menu always started with Thunder, and it was too small on a large computer screen.

- Each type has a `marker` color in `match.json`. The map and the arrows around the truck use it. A bot can have the type of the
  player. Then the bot gets a color that no truck of the match uses (`markersOf`), so two trucks never have the same color.
- The trucks on the map are arrows that show the heading. `map-store` has two more numbers for each truck (D052).
- "POWER READY" pulses. It does not pulse when the system asks for reduced motion.
- The first visit starts with a random truck. After that, the browser keeps the truck of the player. The dev selected this. The E2E
  tests save a fixed truck before the page loads.
- On a computer (`DESKTOP_QUERY`), the menu is 1.25, 1.5 or 2 times larger, and the size of the window selects the step. The truck is
  larger (`desktopViewHeight`), nearer to the center and lower than on a phone. The layout of the phone did not change.
- On a computer, the title is a graffiti piece with the font of the strikes, in the center of the screen (`TitlePaint`). It is
  hidden while a page of the setup is open, because the page uses the same place. The `h1` stays for assistive technology.

**Rejected:** a different first truck, for example Bully, because it also favors one truck. A color for each spawn point, because it
does not agree with the color of the truck.

**Look at it again when:** a new truck type needs a color. The palette has few bright colors that are not in use.

## D115 — Mammoth, Frost and Bully have more detail

2026-12-25 · Proposed

**Why:** the dev asked which trucks look less interesting. Mammoth was one flat brown box with tusks. The noise in the paint of Frost
hid its shape. Bully had large, empty black areas.

- Mammoth has the outline of a mammoth from each side: a hump, wide locks of fur and a longer trunk. A red blanket and ribs of bone
  give it a second color.
- Frost has two rows of ice plates, and a paint with few, large shapes.
- Bully has two red stripes, a chrome side line, and more detail on the engine and the spare tire. Their size did not change.
- Only the look changed, not the hit boxes, the handling or the hashes.

**Rejected:** ears, small locks with light tips, straps, and patterns on the hood and the roof of Mammoth. The dev found them too much
in pixel art.

**Look at it again when:** the dev plays with the trucks.

## D116 — Each powerup has a fixed place and type, and two of them need a jump

2026-12-25 · Accepted

**Why:** the types were random, so an arena could have no repair. Most bots took the nitro refill with almost full nitro. The dev
wants a reason to use the ramps and to go near the traps.

- Each arena has 4 pads: two repairs, one shield and one speed. The dev selected the places. All are in the air at ramps, but the speed
  of Junkyard and Parking and one repair of Stadium are on the floor near traps. The Stadium one is between the sweeper and a fire pit. The
  type is `kind` in `ArenaData.pads`. A pad with `y` is in the air. Each pad returns after 12 s with the same type.
- A truck takes a powerup within 4 m on the floor plane (2.5 m before), because the dev found the pickup too difficult. For a pad in the
  air, the height difference is 2.5 m at most (`airReach`), so a truck on the floor cannot take it.
- The speed raises the forward top speed **and** the engine force by 25% for 8 s, also with nitro and with Plow. With the top speed
  only, the drag keeps the truck below +25%. Measured: +24.5% to +24.8% for all 10 types.
- The shield lasts 8 s, not 5 s. A truck with full HP leaves the repair on the pad.
- Bots drive only to the pads on the floor, because they do not aim their jumps.
- The hash of the 8-bot match changed with the approval of the dev. The golden hash did not change.

**Cost:** at the south ramps of Stadium and on the decks of Parking, a slow truck can take the powerup from the top, without a jump.
Bots almost never have a shield, and in Junkyard and Parking they get a repair only by chance.

**Rejected:** a repair in the center of Stadium, because the sweeper pushes most trucks away from it. Random types, and a nitro refill as the speed powerup.

**Look at it again when:** the dev plays the arenas, or the bots learn to aim a jump.

## D117 — The player selects the weather, and the third weather is a clear night

2026-12-25 · Accepted

**Why:** the menu had no weather, so each match was sunny. The dev selected the night from four ideas.

- The setup list has a "Weather" row: Sunny (the default), Rain and Night. The browser does not keep the choice after a reload.
- The night is dry and dark. Lamps, light shafts and the light of the trucks are stronger. It needed only a data file, and Stadium and
  Parking have their own darker values in `arena-overrides.json`.
- The weather changes only the look, not the grip, the bots or the hashes.

**Rejected:** fog, because it hides trucks from the player but not from the bots. A dust storm and snow, because they need new effects.

**Look at it again when:** the dev plays the night, or wants a weather that changes the grip.

## D118 — Demolisher has a growling engine

2026-12-25 · Proposed

**Why:** the dev found the sound of Demolisher strange and wants an aggressive growl. The old engine ("Old crane, calm idle") had 78% of
its energy below 80 Hz, and the rest was mostly clatter.

- "Growling wrecker" is an odd-fire V6 from 650 to 3600 rpm with the full `growl`, more bark and dirt, little clatter, and no pump.
- The trim gives it the same loudness as the other engines. The nitro did not change.
- This changes the engine of Demolisher in D100. The old versions are still in the truck voice bench.

**Look at it again when:** the dev hears it, or it is too similar to Mammoth, which also has the full `growl`.

## D119 — Online play is a relay with rollback

2026-12-25 · Accepted

**Why:** the sim is deterministic, so the browsers need only the same commands. A server without physics is small and free.

- Each browser runs the full sim, predicts the others for 12 ticks at most, and corrects a wrong prediction with a rollback.
- The relay owns the clock and the confirmed commands. The new layer `src/net/` has the rules, and only `game/` imports it.
- A player who returns gets the confirmed commands and calculates them again. The plan was a state from another player, but
  this way is simpler, and no player must trust another one.

**Cost:** a cheater can see the full state. Each snapshot online allocates approximately 370 KB, which is an exception to the rule
of no allocation in each tick.

**Rejected:** the old plan with Colyseus and physics on the server, because it needs a paid server.

**Look at it again when:** matches need more than 8 players, or slow computers cannot calculate the rollback.

## D120 — The relay runs on Cloudflare Free, and the host is easy to change

2026-12-25 · Accepted

**Why:** the dev does not want to pay, and wants to be able to change the server.

- The rules of a room have no server API. Cloudflare and Node each have a small adapter, and the game knows only a URL.
- No payment card, and never Workers Paid. Above a free limit, Cloudflare gives an error until 00:00 UTC. If it requires a card, stop.
- The relay keeps names only while the room is open, and it keeps no IP address.
- Cloudflare counts the room requests of each IP address, and refuses too many. A room accepts 16 connections at most.
- Log in with `--scopes` and without `billing:write`, and log out of Wrangler after a deployment.

**Look at it again when:** the free limit stops matches.

## D121 — The deterministic build of Rapier

2026-12-25 · Accepted

**Why:** online play needs the same result on each processor. `@dimforge/rapier3d-deterministic-compat` 0.21.0 replaces
`@dimforge/rapier3d-compat` 0.21.0.

- Both hashes changed one time, with the approval of the dev. They are equal in Node, Chromium, Firefox and WebKit on arm64, and CI passes on x86.

**Cost:** Stadium is approximately 20% slower.

## D122 — The sim and the bots are restorable

2026-12-25 · Accepted

**Why:** a rollback goes back to an old tick many times each second.

- `Sim.restore(bytes)` is public. The save now also has the rotation of the wheels. `Bots` saves its memory, its generator and the
  list of humans, so a bot can take a truck at any tick.
- This replaces the limits of D049 and D063.
- After a restore, `collider.parent()` of Rapier gives truck 1 for a collider without a body. Thus the crush check compares the
  colliders and does not use the parent. Before this correction, a truck on the ground near truck 1 could crush it online.

## D123 — The rules of an online match

2026-12-25 · Proposed

**Why:** the dev wants at most 8, and a choice if bots fill the empty places.

- 2 to 8 players. "Bots" fills the match to 8 trucks in total, or it is off. The host selects the arena, the bots, the difficulty
  and the HP. Two players can have the same truck. When the host leaves, the next player is the host.
- All three arenas. Stadium was too slow at first: a correction of 12 ticks took 33 ms, because Rapier needs much time for a wheel
  cylinder on the triangle mesh of the bowl. In a round arena, each wheel collider is now a hull with 16 sides. The correction
  takes 8.5 ms (p95 10 ms, desktop Chromium). The other arenas keep the cylinders, so their physics and the hashes do not change.
- No pause, no restart and no debug tools online. Esc opens the menu, and the match continues.
- The weather is only a look, so each player has the own setting.
- A match stops after 6 minutes, and an unused lobby closes after 10 minutes.

**Cost:** the 16-sided wheel is up to 1.3 cm smaller than the cylinder. This also applies to an offline match in Stadium.

**Rejected:** more rings in the flat part of the bowl (only 20% faster), and round cylinders (not faster).

**Look at it again when:** the dev plays online with friends.
