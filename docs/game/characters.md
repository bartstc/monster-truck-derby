# Characters

A character is a truck type with its own tuning, look and, possibly, a power. Characters are Phase 5
([roadmap.md](./roadmap.md)). This document says which rules keep the code ready for them, and what is not decided.

## What Makes a Character

| Part   | Location                                                                               |
| ------ | -------------------------------------------------------------------------------------- |
| Tuning | `src/data/trucks/<type>.json`. The file name is the id of the type                     |
| Power  | A rule in `src/sim/`, with its numbers in the truck file                               |
| Look   | A model and effects in `src/render/`. They read the sim state and the `SimEvent`s      |
| Lights | Normal front beams for all types, and a typical pattern on the floor. Part of the look |
| Sound  | `src/audio/`, from the same state and events                                           |

A power is always a game rule, because it changes the result of a match. The bolts and the bats are only presentation.

## Rules from Phase 1

These rules keep the cost of characters low. They add almost no work now.

1. **Each truck has its own tuning.** A system gets the tuning of the truck as a parameter. There is no global truck
   tuning.
2. **The state of a truck contains the id of its type.** The renderer and the audio select the look and the sound from
   it.
3. **The arena and the trucks have separate collision groups**, also for the rays of the wheels.
4. **Systems iterate over a list of trucks**, also when there is only one.
5. **Commands go through one place before they reach the vehicle.** A stun can then replace them with neutral commands.

The shape of the powers is in D054.

## Typical Lights

All truck types have the same two normal front beams. The typical light of a character is the pattern on the floor around the
truck (`src/render/ground-light.frag`). It is subtle, and it becomes brighter during the boost. All types use the same
pattern now.

## Shared Rules

- Each type has one active power. The player presses `E`, and the HUD shows `POWER READY`, `POWER 3!` while it is
  loaded, `POWER 9` in the cooldown, and `STUN`.
- Each power has a telegraph of 0.3–0.5 s or more (a glow, a ring or a flash), so that the other trucks can react.
- A power does not change the steering or the normal hits, if the power does not say so.
- A "punch" is a hit of the truck as the attacker, with at least `minDamage` (D054). The game has no punch key.
- A stun gives neutral commands, and a time of immunity follows it (D055).
- The body shell is the same for all types. A type can add its own parts, tones, glow parts and ground symbol (D058).

## Thunder (`thunder`) — built

![Thunder](trucks/thunder.png)

A heavy brawler that loads a lightning punch and stuns a group of trucks. Role: burst and area control.

- **Power: Thunder Punch.** Press to load for 4 s. The next punch releases the lightning at the target. The target and
  each truck within 11.75 m of it (about 2.5 truck lengths) are stunned for 1 s. The attacker is not stunned.
- **Cooldown:** 14 s after a release. After a load time without a hit, only 50% (7 s).
- **Telegraph:** while it is loaded, a hex ring crackles around the truck in white and amber. Stepped yellow arcs
  jump from the coil tips to the ram, the glow parts stay on, and the ground symbol is brighter (`loadStrength`).
- **Release:** a white flash of 1–3 frames, a branching stepped bolt from the sky, and a stepped yellow shock
  ring on the ground. A stunned truck shows a blinking bolt.
- **Idle:** the capacitor cells, the coil tips and the other glow parts flicker.
- **Counterplay:** stay out of the radius, avoid the punch, or drop the charge with an EMP (not built).
- **Weakness:** easy to predict while it is loaded. No help for mobility.
- **Tuning:** heavier (3,400 kg) and slower (30 m/s). The numbers are in `src/data/trucks/thunder.json`.
- **Paint:** `blue` body, cyan neon and strong yellow `volt` stripes (`src/data/truck-paint/thunder.json`, only a legend).
- **Parts** (`truck-geometry.ts`): a hammer-head ram with a headlight bar, two tesla coils (a wide base, tight amber windings, a round chrome top load and a spark tip) with a cyan arc between them, a zig-zag
  bolt light bar on the roof, stacked capacitor cells and armor skirts on the sides, cables, twin exhaust stacks, glowing
  hood vents, and a flat spoiler with a bolt cutout. The glow parts are a separate mesh (`createThunderGlowGeometry`).
- **Wheels:** an amber hub, a yellow ring, a blue rim with six spokes, and nine narrower tread blocks.
- **Tail lights:** a yellow zig-zag bolt on each side.
- **Ground symbol:** a double hex ring in `volt` with a pixel bolt that points to the front, an amber glow and the cyan
  inner beams. The ring turns slowly.

## Cyberpunk (`default`) — built

![Cyberpunk](trucks/cyberpunk.png)

A hacker rig that stops powers instead of damage. Role: counter and utility. The id of the type stays `default`.

- **Look.** Refer to [truck-look.md](./truck-look.md). Do not use the name or the shape of the "Cybertruck", because they
  belong to Tesla. Gunmetal indigo with neon seams, magenta accent and acid-green glitch pixels. The ground symbol is a
  circuit reticle ring.
- **Parts (built):** a long, high spoiler on slanted struts with end plates and a neon edge, four thin linear tail
  lights over the full width, a thin light line across the nose, and a low, sharp wedge nose that continues the hood, with
  Y-shaped neon light lines, dark intakes, a thin splitter and a neon lip (`addCyberFront` in `cyber-geometry.ts`). A dark data core stands in the bed, with neon slats, acid-green glitch
  pixels and an antenna mast with a dish and a tip light. Neon circuit traces with pads run on the doors (`addCyberRig`). The wheels have a magenta hub, a cyan ring and five spokes
  (`wheelStyle`). The light lines use the magenta `neon` tones.
- **Power: EMP Pulse.** Press to charge for 0.4 s. Then a pulse goes out to about 3 truck lengths. Enemy trucks in it
  lose an active power (a loaded Thunder Punch, Cryo Mode) and cannot use a new power for about 1.5 s.
- **Cooldown:** 18 s.
- **Limits:** no effect on the steering, the speed or the hits. It removes ground effects in the radius, for example a
  frost trail (an inference of the design, not confirmed).
- **Telegraph:** a cyan ring on the ground during the charge. It stays on, turns in steps and pulses, and it does not
  crackle like the load ring of Thunder. The HUD of the trucks in range glitches.
- **Weakness:** no direct damage. Weak against trucks that do not use their power.

## Frost (`frost`) — built

![Frost](trucks/frost.png)

A hunter that needs two hits, but freezes its victim. Role: control of one target.

- **Power: Cryo Mode.** Active for 6 s. The truck leaves a frost trail: a truck on it is slower by about 40% for 4 s for
  each segment. Punches apply Chill (slower by about 25%). A second punch on a chilled target within 4 s freezes it for
  about 1.5 s.
- **Cooldown:** 18 s.
- **Limits:** a frozen truck cannot move or punch. After a freeze, the target is immune to a freeze for 4 s.
- **Telegraph:** icy mist and sparkles around the truck. The trail shows on the ground.
- **Weakness:** needs two hits in a time window. Weak against groups.
- **Look (built, no power yet):** an original ice shark. Do not copy a real shark truck.
  - Body: pale icy blue on the hood, the roof and the top of the box, and white on the lower sides and the bumper. A
    jagged, dithered frost line separates them (`src/data/truck-paint/frost.json`, D076).
  - Front: a long snout over a wide, very dark mouth with 5 thick icicle teeth, a long lower jaw as the ram, and two
    small, angled cyan eyes in dark sockets.
  - Rear: a closed, streamlined box over the bed, from the cabin roof to the tailgate, with a dark side window. Its roof
    goes down in a curve to the rear. A big, swept dorsal fin of faceted ice stands on the box. It has a light face, a
    darker blue face and a white edge with two chips. A white frost patch is at its base. The fin is higher than the
    collision shell.
  - Tail: a small, upright ice tail fin at the rear end of the box.
  - Sides: three thick, dark gills on each side. They glow in Cryo Mode.
  - Wheels: a white rim with six spokes like a snowflake, a cyan hub and ring, and cyan ice studs in the tread.
  - Tail lights: a row of cyan icicles that hang from one line on each side.
  - Ground symbol: a white crystal hexagon with spikes on its corners and a snowflake of six arms inside.
  - Tuning: a copy of `default.json` in `src/data/trucks/frost.json`. Cryo Mode is not built.

## Dracula (`dracula`) — built

![Dracula](trucks/dracula.png)

A cyberpunk-gothic vampire truck that heals when it bites. Role: a brawler that stays in the fight.

- **Power: Blood Drain.** Press to load for 4 s. The next punch that lands heals Dracula by about 12% of max HP.
- **Cooldown:** about 20 s, half of it after a miss. The heal is about 12% of max HP (D064).
- **Limits:** an EMP cancels the load. The Thunder stun does not stop it.
- **Telegraph (not built):** the jaw opens wide, the fangs glow, wisps rise and bats orbit. At the bite the jaw snaps
  shut, and a beam links the two trucks for about 6 frames.
- **Look (built, no power yet):** original. Do not copy the head, horns or tongue of an existing character.
  - Body: black and red (`src/data/truck-paint/dracula.json`), with red stripes and red neon seams.
  - Front: a fanged monster mouth. Two long bone fangs and small teeth stand in front of the upper jaw. The lower jaw is
    a wide bumper with large teeth up at its front edge. A crimson throat glows deep in the mouth.
  - Cabin: two crimson eye slits on the windshield that slant up to the sides. No roof lamps.
  - Rear: a ragged cape from the roof over the bed, in stepped rows with a crimson lining. It flutters in 4 frames.
    High collar fins behind the cabin, lined with crimson. Twin exhaust stacks with glowing tips.
  - Sides: crimson bat-wing ribs on each door. They are also the bat emblem.
  - Idle: the throat, the eyes and the stack tips pulse like a slow heart beat.
  - Wheels: a red hub and rim ring, a black rim with four spokes like a cross, and 8 tread blocks.
  - Tail lights: a red fang on each side that points down, and a thin bar between them.
  - Ground symbol: a dim crimson pool, 1.4 times the footprint, with stepped rings that move slowly out and a bat in
    the middle.
  - Tuning: a copy of `default.json` in `src/data/trucks/dracula.json`. Blood Drain is not built.

## Toxic (`toxic`) — built

![Toxic](trucks/toxic.png)

A hazmat tanker that poisons the trucks it punches. Role: a brawler for crowds.

- **Power: Venom Strike (D065).** Active for 5 s. Each punch that lands gives the target one poison stack, and splashes
  one stack to each other truck in 7 m of the target. A stack lasts 3 s and gives 3% of max HP each second. A truck has
  3 stacks at most. A truck with poison cannot heal (repair pad, drain).
- **Cooldown:** 16 s.
- **Limits:** only a landed punch splashes, so the poison does not spread in a chain. An EMP ends the active time, but
  the poison stays. The owner of a stack gets its damage, its KO and the stopped heal.
- **Look of the power:** the tanks glow more and boil, the ground sign is brighter, and a hex ring crackles around the
  truck. Each poison punch shows a solid acid-green ring that grows to the splash radius, acid drops that jump up, a
  low acid wave on the floor, and acid puddles. A large puddle stays at the target and 3 small ones around it for 3 s.
  Then they shrink in steps. The puddles are only a look and do no damage. A poisoned truck has rising bubbles and one
  acid-green flask icon above it for each stack (1 to 3, in a row). The flasks flicker each 0.5 s. They go higher when
  the truck also has a stun, freeze or lock icon.
- **Look (built, no power yet):** an original hazmat tanker.
  - Body: teal (`src/data/truck-paint/toxic.json`), with acid-green stripes and neon, and orange hazard accents.
  - Front: a faceted teal armor plow with a steel blade, chamfered wings that go back to the fenders, a dark middle rib
    with a green light line, rivets, green wing lamps and short orange stripes on the lower edge. Above it, a dark
    gas-mask grille with a green slit and two flat round filters with an acid-green face. Armor plates over the windshield leave a narrow
    visor slit.
  - Bed: a big orange hazard barrel stands in the middle, with dark ribs, a trefoil sign and a glowing green lid that
    runs over. Two glass tanks of glowing green liquid lie across the bed before and behind it, with steel bands,
    orange valves and pipes to the barrel.
  - Roof: two vent stacks with hoods, and a green hazard beacon that turns in steps. No roof lamps.
  - Sides: riveted armor plates, a green trefoil and an orange warning triangle on each door, and orange stripes on
    the skirts.
  - Rear: a rack of two orange drums on the bumper, and a green drip under the exhaust.
  - Idle: the bubbles on the tanks and the barrel, and the mist over the vents, come and go in steps.
  - Wheels: a lime hub, an acid-green ring, a teal rim with three spokes like a trefoil, 6 tread blocks, and acid
    marks on both sidewalls.
  - Tail lights: two orange hazard chevrons on each side.
  - Ground symbol: a double hex ring in acid green with a trefoil of three circles inside, and a lime inner ring.
  - Tuning: `src/data/trucks/toxic.json`, field `toxic`.

## Mammoth (`mammoth`) — built

![Mammoth](trucks/mammoth.png)

A heavy, furry truck with two tusks. Role: the heavy ram that throws trucks away.

- **Power: Stampede.** The next hit in 4 s (at least `minDamage` 20) gives the target a speed of 14 m/s away from the
  Mammoth, and a little up. The other trucks within 8 m of the target get 6 m/s away from the target. The push is an
  impulse on the Rapier body, scaled by the mass of each truck.
- **Cooldown:** 16 s after a hit. 50% of it after a load time without a hit.
- **Tuning:** a copy of `frost.json` without the power, but heavier and slower: 3800 kg, a top speed of 28 m/s, and
  22800 N for each rear wheel, so that it speeds up like the others.
- **Look:** an original design. The body of Frost with the closed box, but without the fin.
  - Body: brown (`src/data/truck-paint/mammoth.json`, the `brown` ramp), with orange accents and amber lamps.
  - Front: a round brow over the grille, a short dark trunk over the bumper, small amber eyes, and two bone tusks
    that curve forward and up past the bumper. The tusks are thick and have one smooth
    curve. The trunk, the tusks and the ridge are separate meshes in `MammothRig`.
  - Fur: a ridge of six thick brown tufts that lean back, along the roof and the box.
  - Strips: orange and bone, without cyan.
  - Ground symbol: one dim orange ring. The bright rune circle shows only during the power.
  - Side pipes: a thick chrome pipe on each side skirt, with four bronze heat rings and a dark open end at the rear (idea 4
    of "Truck Detail Ideas").
  - Wheels: a bone hub, an orange ring, a brown rim with four thick spokes and 6 tread blocks.
  - Tail lights: two round amber lamps on each side.
  - Power look: an orange load ring, an orange release ring with the radius of the push, and the moving parts and dust in
    "Active look" below.

## Hades (`hades`) — look, power and sounds built

A truck of hot cast metal. Role: pressure and contagion. The power Ignite sets trucks on fire, and the fire goes from
truck to truck in a crash (D075).

- **Tuning:** a copy of `default.json` with its own power: 3200 kg, a top speed of 31 m/s, and 19200 N for each rear
  wheel, so that it speeds up like the others.
- **Look:** the model is in `src/render/hades-geometry.ts`. It has its own paint maps in
  `src/data/truck-paint/hades.json`, with the sizes of the default maps.
  - Body: an orange hood that is hottest at the nose, a dark red cabin and a dark brown bed.
    The metal parts are copper, rust brown and red. They do not use `chrome` or `navy`, because the palettes of the
    arenas make these ramps blue and violet.
  - Front: a firebox grille with five glowing gaps, and a red cast bumper. A red heat shield is above the roof.
  - Side pipes: two copper pipes on each side. They come out behind the cab and bend up (idea 4 of "Truck Detail Ideas"). The smoke
    and the boost flames come from their ends.
  - Bed: a ladle of molten metal between two posts, a spout above the tailgate, and four cooling fins on each side.
  - Wheels: a copper hub, a glowing orange ring and brown-black tires. Tail lights: a tall red slot on each side.
  - Ground light: an orange ring that eight cracks break, and a red inner ring.
  - Idle: the grille and the molten metal pulse in 2 s.
- **Power: Ignite (D075).** A telegraph of 0.4 s, then 5 s in which each punch of at least 20 damage sets the target on
  fire. Cooldown 14 s.
  - The fire takes 1.8% of the maximum HP each second for 5 s (9%). A new punch moves its end to 5 s from then.
  - A hit of at least 20 damage between a burning truck and a different truck passes the fire on, for the time that
    remains. It does not pass on below 1 s, and never to its owner. `spread: false` turns this off.
  - A repair (also with poison), a freeze or the elimination ends the fire. A frozen truck and a wreck do not catch fire.
  - An EMP ends the power, but the fires stay. They also stay after the elimination of their owner.
  - Two owners: the fire that ends later wins, and its owner gets the damage.
- **Power look:**
  - Telegraph: the grille, the hood slots, the cabin lines and the ladle heat up one after the other, 0.1 s each.
  - Active: all these parts glow, flames come from the side pipes and sparks fall from the spout. In the last second
    the parts and the pipe flames flicker at 6 Hz.
    The ladle is a volcano: one large eruption at the start, then a burst of lava each 0.8 s. Small lava puddles appear
    around the truck. They are only a look and do no damage. They use the 16 puddle slots of the Venom splash. In the cooldown the grille is dark red.
  - New fire: a yellow disc, a ring of 4 m and 12 sparks at the target.
  - Burning truck: pixel flames on the hood, the roof and the bed, embers that rise, and an orange flame icon. The paint
    does not change. A brown puff shows the end of the fire.
- **Sounds:** a burner loop, a whoomph at each new fire, and a crackle on each burning truck ([audio.md](audio.md)).
- **Not built:** the bot tuning and the debug panel.

## Truck Detail Ideas

These are ideas of the dev. Idea 4 is built on Mammoth with horizontal pipes. Hades gets the version with pipes that
bend up. The dev keeps ideas 1, 2, 3 and 5 for the next trucks.

1. **Two vertical exhaust pipes at the front.** They stand on the hood, one on each side, as in the
   [long pickup](./references/truck-long-pickup.png). The picture also shows flames and smoke from the pipes. The truck
   now has two short pipes at the rear.
2. **Tall front stacks with flames.** Two tall pipes stand up through the hood behind the grille. Each pipe has a bend
   and a flame at the top. Refer to [front pipes](./references/truck-front-pipes-green.png). A big chrome grille and a
   low bumper go with them.
3. **A lamp bar on the roof.** Four round lamps in a row on the front edge of the roof. Refer to
   [roof lamps](./references/truck-roof-lamps.png). The lamps must stay inside the collision shell or above it.
4. **Side pipes.** Chrome pipes that come out of the side behind the cab, bend up and throw flames. Refer to
   [side pipes](./references/truck-side-pipes.png).
5. **An engine in front.** An open engine block with a blower and a hood scoop above the hood. Refer to
   [hood scoop](./references/truck-hood-scoop.png) and the right side of [roof lamps](./references/truck-roof-lamps.png).

The pictures are only references for the look. They are not assets of the game, and the game must not copy them.
Give each idea to one type at most, so that the types stay different. Ideas 2–5 are from 2026-12-20.

## Power Implementation

`src/sim/powers/update-powers.ts` has all powers, and `ignite.ts` has the fire of Hades. The numbers are in the power field of each file in
`src/data/trucks/`.

- **Timers.** `powerTicks` counts the load (Thunder, Drain), the charge (EMP) or the active time (Cryo, Toxic, and Ignite with its telegraph). An EMP
  sets `powerTicks` to 0 and starts the full cooldown. It also sets `powerLockTicks`.
- **Status.** `slowTicks` and `slowShare` scale the engine force and the top speed. The largest share wins.
  `chillTicks`, `frozenTicks` and `freezeImmuneTicks` are for Cryo. A frozen truck gets neutral commands.
  `poisonTicks` and `poisonOwners` are the 3 Venom Strike stacks (`POISON_SLOTS`). A stack stops the repair pad and the
  drain heal. `poisonDealt` and `healBlocked` count the results of the owner.
  `fireTicks` and `fireOwner` are the one fire of a truck, and `fireDealt` counts its damage for the owner. The spread
  reads the fires from before the tick, so the order of the hits does not change the result.
- **Trails.** `SimState.trails` is a pool of 64 segments. Cryo drops a segment each 0.2 s. A new segment
  replaces the oldest when the pool is full. A truck is immune to its own trail.
- **Look.** `PowerView` shows a hex ring in the colors of the type while the power is on, a release ring and an icon for stun (white bolt) and lock (magenta bolt). `PowerParticles` adds blocks
  (`render.json` `powerParticles`), and each kind moves in its own way. Dracula: drops fall straight down from the
  body while the drain is loaded, and a flat splatter goes out on the floor at the heal. Toxic: small glowing bubbles
  rise from the truck in Venom Strike and from a poisoned truck, and a low gas wave goes out at the start. Frost: large slow vapor creeps
  out along the floor from the truck, the trail and a frozen truck, and a cold wave goes out at the start. Blood and
  vapor have no glow, so that they do not look like neon. The rings of Frost and Toxic are
  see-through (opacity 0.35). A trail has no floor shape: only vapor or acid rises from it.
- **Active look.** Each type adds its own effect to the load ring while the power is on. `TruckView` shows glow
  meshes from `power-glow-geometry.ts`. `PowerParticles` takes the `TruckView` and spawns blocks at model points.
  - Cyberpunk: the bed has a server rack with a steel frame, 4 units with 2 LEDs each, vent slots and a cable to the
    cabin. While the EMP charges, the LEDs blink fast, cyan data streams from the slats and the antenna flashes. After
    the pulse, glitch pixels jump off and the LEDs go dark one by one in 1 s. When the EMP is ready, the LEDs blink
    slowly. In the cooldown they stay on.
  - Frost: a bright fin grows 30% larger than the ice fin, and the gills pulse cyan. Ice shards fall from the fin, and
    cold mist comes from the mouth.
  - Dracula: the throat, the eyes and the fangs glow crimson without a pulse. 3 pixel bats circle above the truck.
    Blood drips from the fangs.
  - Toxic: acid jets shoot up from the barrel lid in bursts, and small acid puddles appear around the truck. They use
    the 16 puddle slots of the Venom splash, so many puddles can replace old splash puddles.
  - Mammoth (`MammothRig`, D076): at the start, the trunk lifts, the eyes flash and two steam bursts come from the front.
    While the power is loaded, the ridge is 0.2 m higher and the tusks glow from the base to the tip as the time passes.
    The truck stomps 2 times per second, and each stomp makes a dust ring and a body dip of 0.05 m. In the last second it
    stomps 4 times per second and the tusks flicker. At a hit, the tusks move 0.3 m forward and flash, a dust ring grows
    to the radius of the push, and 12 dirt chunks fly in the direction of the target. Without a hit, one steam puff comes
    out, the trunk drops and the glow fades in 0.3 s. The body dip is only in the render.
- **Status look.** A frozen truck has ice-white paint and no status icon. A chilled or slowed truck has pale
  paint and no status icon. Small amber bolts jump around a stunned truck, besides the bolt icon. A Dracula bite
  throws blood up from the bitten truck and leaves blood puddles for 3 s, like the Venom Strike acid. The game finds
  the place of the bite from the `hit` event of the same tick. These looks are only in `render/` and `game/`.
- **Garage.** A drag with the right mouse button turns the garage truck (`garage.json` `dragRadPerPixel`), and the
  truck stops its own turn during the drag. A right click without a move stops or starts the turn. Each 5 s (Hades: 8.9 s, because it shows the real time of Ignite) the garage truck shows its load ring, a trail behind it and its release (`garage.json` `demo`). The setup
  shows the power name, its text, the cooldown, the top speed and the mass.
- **HUD.** A power bar under the nitro bar fills in the cooldown. The text shows only the states.

## Open Questions

- Do names such as Thunder need a different look, so that they do not resemble a protected character?
- Can a stunned truck keep a loaded power? Now the load time continues during a stun.
