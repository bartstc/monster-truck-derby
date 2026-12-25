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

A power is always a game rule, because it changes the result of a match. The bolts are only presentation.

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
- The game does not show the ground symbols, the load rings and the release rings now, except the shock ring of Thunder (D083). The text below describes the hidden code.

## Thunder (`thunder`) — built

![Thunder](trucks/thunder.png)

A heavy brawler that loads a lightning punch and stuns a group of trucks. Role: burst and area control.

- **Power: Thunder Punch.** Press to load for 4 s. The next punch releases the lightning at the target. The target and
  each truck within 11.75 m of it (about 2.5 truck lengths) are stunned for 1.5 s. The attacker is not stunned.
- **Cooldown:** 10 s after a release. After a load time without a hit, only 50% (5 s).
- **Telegraph:** while it is loaded, a hex ring crackles around the truck in white and amber. Thick, stepped
  yellow arcs jump from the side coils to the ram, and cyan arcs jump between the three rear coils and between the two front coils (`ThunderArcs`). The glow parts stay on, and the ground symbol is brighter (`loadStrength`).
- **Release:** a white flash of 1–3 frames, a branching stepped bolt from the sky, and a stepped yellow shock
  ring on the ground. Small bolts jump around a stunned truck.
- **Idle:** the capacitor cells, the coil tips and the other glow parts flicker.
- **Counterplay:** stay out of the radius, or avoid the punch.
- **Weakness:** easy to predict while it is loaded. No help for mobility.
- **Tuning:** heavier (3,400 kg) and slower (30 m/s). The numbers are in `src/data/trucks/thunder.json`.
- **Paint:** `blue` body, cyan neon and strong yellow `volt` stripes (`src/data/truck-paint/thunder.json`, only a legend).
- **Parts** (`truck-geometry.ts`): a hammer-head ram with a headlight bar, two tesla coils (a wide base, tight amber windings, a round chrome top load and a spark tip) with a cyan arc between them, a lower and thicker core coil on the floor of the bed, two small coils on the front corners of the hood, a zig-zag
  bolt light bar on the roof, stacked capacitor cells and armor skirts on the sides, cables, twin exhaust stacks, glowing
  hood vents, and a flat spoiler with a bolt cutout. The glow parts are a separate mesh (`createThunderGlowGeometry`).
- **Wheels:** an amber hub, a yellow ring and a blue rim with six spokes. The dark tread has nine V bars
  with deep gaps.
- **Tail lights:** a yellow zig-zag bolt on each side.
- **Ground symbol:** a double hex ring in `volt` with a pixel bolt that points to the front, an amber glow and the cyan
  inner beams. The ring turns slowly.

## Junkburner (`junkburner`) — built

![Junkburner](trucks/junkburner.png)

A rusty pickup with a stolen jet engine. Role: a burst of speed in one aimed direction (D078).

- **Look.** Faded teal paint with large rust patches and bolted steel plates. Four more plates are welded on the sides, in
  steel, red and rust. A big jet engine lies in the bed, above the roof line. It has a thick intake ring with 5 blades, a
  red band, two copper pipes, a wide nozzle of 6 plates, 2 straps, a chain and a fuel pipe. The front has a
  scrap plow with 4 blunt spikes and two different round lamps. The left door is from a different truck. The parts are in
  `junkburner-geometry.ts`.
- **Wheels:** four different scrap wheels with deep gaps in the tread (`truck-geometry.ts`). One has rusty plates and a
  missing block, one has the bars of a tractor tire, one has chains, and one is brown with steel patches.
- **Ground symbol:** none, and no glow. Only the beams of the lamps are on the ground (D079).
- **Power: Full Send.** Press to charge for 0.3 s. Then the truck gets +16 m/s in 0.25 s, in the horizontal direction of
  its front. The launch never pushes the truck above 48 m/s, also with the boost. Above the usual top speed, the truck
  loses 12 m/s each second. The power gives no stun, no status and no damage bonus. The speed makes the hit strong.
- **Cooldown:** 10 s from the launch.
- **Limits:** a minimum of 2 wheels must touch the ground at the start. A stun or a freeze in the charge stops the launch, and
  the cooldown is then 6 s. After the launch, a stun or a freeze does not remove the speed.
- **Telegraph:** the nozzle goes from red to yellow, and the rear of the truck goes down.
- **Weakness:** the launch does not steer. A miss often ends at a wall.

## Frost (`frost`) — built

![Frost](trucks/frost.png)

A hunter that needs two hits, but freezes its victim. Role: control of one target.

- **Power: Cryo Mode.** Active for 6 s. The truck leaves a frost trail: a truck on it is slower by about 40% for 4 s for
  each segment. Punches apply Chill (slower by about 25%). A second punch on a chilled target within 4 s freezes it for
  about 1.5 s.
- **Shatter (D090):** the first ram by Frost on a truck that it froze does 40% more damage and ends the freeze. The ice
  breaks into 14 pieces that fly in the direction of the hit. The ram needs 20 damage or more, and a crush does not count.
- **Cooldown:** 16 s.
- **Limits:** a frozen truck cannot move or punch. After a freeze, the target is immune to a freeze for 4 s.
- **Telegraph:** icy mist and sparkles around the truck. The trail shows on the ground.
- **Weakness:** needs two hits in a time window. Weak against groups.
- **Look:** an original ice shark. Do not copy a real shark truck.
  - Body: white with a few large, pale blue shapes on the hood and the roof, a pale blue line along each shoulder, and one
    regular, jagged frost line on the sides (`src/data/truck-paint/frost.json`, D076, D115).
  - Front: a long snout over a wide, very dark mouth with 5 thick icicle teeth, a long lower jaw as the ram, and two
    small, angled cyan eyes in dark sockets.
  - Rear: a closed, streamlined box over the bed, from the cabin roof to the tailgate, with a dark side window. Its roof
    goes down in a curve to the rear. A big, swept dorsal fin of faceted ice stands on the box. It has a light face, a
    darker blue face and a white edge with two chips. A white frost patch is at its base. The fin is higher than the
    collision shell.
  - Back: a row of six ice plates on each side of the fin, from the roof to the tail. The plates lean out and back.
  - Tail: a small, upright ice tail fin at the rear end of the box.
  - Sides: three thick, dark gills on each side. They glow in Cryo Mode. Below them, a side fin of ice
    points out between the wheels. It has a light front, a dark rear and a white edge with one chip.
  - Wheels: a white rim with six spokes like a snowflake, a cyan hub and ring, and cyan ice studs in the tread.
  - Tail lights: a row of cyan icicles that hang from one line on each side.
  - Ground symbol: a white crystal hexagon with spikes on its corners and a snowflake of six arms inside.
  - Tuning: a copy of `default.json` in `src/data/trucks/frost.json`, plus the `cryo` values.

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
  - Body: brown (`src/data/truck-paint/mammoth.json`, the `brown` ramp), dark at the bottom and light at the top, with orange
    accents and amber lamps.
  - Front: a brow with four wide locks of fur, a trunk with dark rings, small amber eyes, and two bone tusks that curve forward
    and up past the bumper. The tusks are thick at the base and have one steel band. The tip of the right tusk is broken.
  - Fur: nine wide locks in one color hang along each side and over the wheels.
  - Hump: a high hump behind the cabin. From there, the back goes down to the tail with a ridge of four thick tufts. The hump and
    the ridge are one mesh, so the two rise in the power. The trunk, the tusks and this mesh are in `MammothRig`.
  - War gear: a dark red blanket on the box, and three thick ribs of bone over it.
  - Rear: a bumper from one long bone, and a short tail of fur.
  - Few, large details: many small parts looked noisy in pixel art (D115). The hood and the roof have no pattern.
  - Strips: orange and bone, without cyan.
  - Ground symbol: one dim orange ring. The bright rune circle shows only during the power.
  - Side pipes: a thick chrome pipe on each side skirt, with four bronze heat rings and an end that bends out in front of the rear wheel. The
    smoke and the boost flames come out there, so it has no rear pipes (idea 4
    of "Truck Detail Ideas").
  - Wheels: a bone hub, an orange ring, and a brown rim with four thick spokes. The dark tires have 6 blocks
    with deep gaps, and a small brown nail on both shoulders of each block.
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
  - Front: a firebox grille with five glowing gaps, and a red cast bumper. A red heat shield is above the roof,
    with four round yellow lamps on its front edge (idea 3 of "Truck Detail Ideas").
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
  - A repair, a freeze or the elimination ends the fire. A frozen truck and a wreck do not catch fire.
  - The fires stay after the elimination of their owner.
  - Two owners: the fire that ends later wins, and its owner gets the damage.
- **Power look:**
  - Telegraph: the grille, the hood slots, the cabin lines and the ladle heat up one after the other, 0.1 s each.
  - Active: all these parts glow, flames come from the side pipes and sparks fall from the spout. In the last second
    the parts and the pipe flames flicker at 6 Hz.
    The ladle is a volcano: one large eruption at the start, then a burst of lava each 0.8 s. Small lava puddles appear
    around the truck. They are only a look and do no damage. There are 16 puddle slots, and a new puddle replaces the oldest. In the cooldown the grille is dark red.
  - New fire: a yellow disc, a ring of 4 m and 12 sparks at the target.
  - Burning truck: pixel flames on the hood, the roof and the bed, and embers that rise. It has no icon (D084). The paint
    does not change. A brown puff shows the end of the fire.
- **Sounds:** a burner loop, a whoomph at each new fire, and a crackle on each burning truck ([audio.md](audio.md)).
- **Not built:** the bot tuning and the debug panel.

## Nomad (`nomad`) — built

A hard desert raider that travels alone. Role: defense. Theme: "Calm outside. Steel inside." It wins when the enemy attacks at the wrong time (D088).

- **Power: Hidden Spikes.** At the press, a push without damage: all trucks within 8 m get 15 m/s away from Nomad and leave the floor
  for a moment (D104). A truck that stands moves about 12 m (from its side) to 30 m (from its front or rear). Then, for 3 s, the attacker takes the damage of its own ram or crush, up to 25%
  of its maximum HP for each hit. Nomad takes nothing. Cooldown 19 s (D102).
- **Limits:** walls and fire are not returned. A punch keeps its knockback and its status. Between two trucks with spikes,
  nothing goes back.
- **Weakness:** slow (29 m/s). An enemy can wait for 3 s and then attack.
- **Tuning:** 3300 kg and 19500 N for each rear wheel.
- **Look** (`nomad-geometry.ts`): pale sand paint over a brown lower part, three dark steel plates on each side, and a canvas tent
  over steel ribs in the bed. A rolled canvas lies on the roof. The large spikes at the front and on the sides show only their
  tips. The spikes below the canvas are hidden.
  - Front: four steel blades that point down and forward, with shelves between them and a chrome grille. The lamps are two slits.
  - Rear: two flags on leaning poles, one red and one black. They hang when the truck stands, and go up with the speed. The
    tailgate shows the upper mount of two thick shocks.
  - Pipes: two on each side. They go along the door and then up over the rear wheel. Each one has a nitro flame.
  - Wheels: a closed steel hub with six bolts, and tractor tires with dust. The rear wheels are double, but only in the render.
- **Power look** (`NomadRig`): at the press the lamp slits become bright, and the spikes come out with a cloud of sand, a
  fast wall of sand to the edge of the push and heavy chunks. The pushed trucks flash white. If the player makes the push or gets
  it, the camera has the shake, the zoom and the hitstop of a large hit. A
  light goes over the tips each 0.5 s. They go back in 0.2 s. A hit on the spikes throws 10 splinters at the attacker, which
  flashes white. The spikes do not change the collision shell.
- **Not built:** the canvas and the plates do not move, and no sand blows around the truck while the spikes are out.

e spikes do not change the collision shell.

## Bully (`v8-truck`) — built

A muscle pickup with a bare V8. Role: a straight run through a group (D089). "Bully" is a working name.

- **Power: Plow.** A warning of 0.3 s, then 3 s with 60% more mass, 2.5 times the engine force and a fixed top speed of 38 m/s.
  The steering is 50% weaker. A hit does not end it. Cooldown 14 s.
- **Limits:** a stun or a freeze ends Plow. The boost does nothing in this time and uses no nitro.
- **Weakness:** it cannot turn in Plow. An enemy steps to the side.
- **Tuning:** 3500 kg, 30 m/s and 21000 N for each rear wheel. The chassis does not bounce (`restitution` 0).
- **Look** (`v8-truck-geometry.ts`): an old muscle coupe on large wheels, in black and red. It has a long flat hood and a low roof
  that goes down to the tail in one line. A wide red band goes around the tail. Two red stripes go over the hood, the roof and the
  trunk cover, and a thin chrome line goes along each side. It has no brand and no logo.
  - Engine: a chrome blower with a scoop of three round intakes, red covers on the cylinder banks and a belt. Each intake has a red
    flap. Each cover has a chrome rail with bolts and four orange ignition wires. A copper fuel pipe is on each side.
  - Front: a wide dark mouth with a thin chrome frame, two round lamps on each side and a bull bar of tubes.
  - Rear: one large spare tire with five chrome spokes, a red strap and a steel holder, one wide red light panel and a bumper made of tubes.
  - Sides: four short chrome pipes on each side.
  - Idle: the engine shakes by one art pixel, and the truck rocks a little.
  - Wheels: chrome hubs with five thick spokes and a red ring. The rear tires are 15% wider, only in the render.
- **Power look** (`V8TruckRig`): flames from all pipes and tire smoke in the warning. Then the rear goes down, the blower glows, the
  pipes fire one after the other, and the tires leave two marks for 3 s. Each hit throws a wide fan of sparks. A backfire and
  black smoke show the end.

## Hornet (`hornet`) — built

A light sports car on large wheels. Role: hit and run (D087).

- **Power: Sting.** A dash to the front: +18 m/s in 0.1 s, up to 50 m/s, without a warning. Above the usual top speed, the
  truck loses 10 m/s each second. The first punch in 1 s after the press does 30% more damage, from each side.
- **Cooldown:** 6 s, from the press. A hit or a miss does not change it.
- **Limits:** at least 2 wheels must touch the ground. A stunned or frozen truck cannot use it, and fire continues to burn.
  Walls and trucks stop the dash. A punch below 20 damage does not use the bonus, and a crush gets no bonus.
- **Weakness:** very light, so each hit that it does not avoid hurts it. Hornet can be hit in the dash.
- **Tuning:** 2500 kg, 35 m/s and 16500 N for each rear wheel.
- **Look** (`hornet-geometry.ts`): amber and yellow paint over a dark violet sill, with a violet stripe over the hood and the
  roof. The form is streamlined: a low nose, a low and narrow teardrop roof, and an engine cover with dark slats that goes to the
  tail in one line. Round, wide fenders stand over the wheels, and the body is narrower between them. The front of each rear
  fender is a dark air intake. A wide dark grille between two yellow corners, a wide splitter, a rear wing on two struts and
  a tall diffuser with four yellow fins. One flat, wide exhaust pipe in the center turns up, and the nitro flame follows it.
  It has no headlights and no roof lamps.
  - Wheels: a dark violet rim with an amber ring, and 8 narrow paddles.
  - Tail lights: two wide red lamps that become thin to the center.
  - Ground symbol: three arcs that turn fast, with a thick head and a thin tail. It is hidden (D083).
- **Power look** (`HornetRig`, `DashCopies`): the front goes up 8° for 0.15 s, only in the render. Three flat `violet` copies
  stay behind the truck and fade in 0.25 s. The rear wheels leave two short marks and a small puff of dust. The camera of the
  player makes a short zoom kick.

## Demolisher (`demolisher`) — built

A pickup with a crane and a steel ball. "Everything near it falls down." Role: damage to all near trucks (D092).

- **Power: Wrecking Ball.** A warning of 0.4 s, then two turns in 2 s, 4.2 m from the truck. The ball starts at the rear and goes to
  the left side first. Each hit takes 6% of the maximum HP and pushes with 5 m/s along the path. Cooldown 15 s.
- **Limits:** one hit for each truck in each turn. A stun or a freeze stops it. A stop in the warning gives a cooldown of 7 s.
- **Weakness:** it does nothing at a distance. An enemy can drive away in the warning.
- **Tuning:** 3500 kg, 29 m/s and 21000 N for each rear wheel.
- **Look** (`demolisher-geometry.ts`, D113): a heavy demolition pickup in dark green with an open bed. The front has a curved steel dozer
  blade with amber stripes and six teeth. Narrow lamps are below a black brow, and the hood has a large scoop. The fenders are flat plates
  with steel edges and bolts. The cab has a roll cage, a steel mesh on the windshield and two amber beacons. Two vertical exhaust pipes
  are behind it. The bed has only the crane and two folded supports. The crane arm is a steel lattice with an amber band, a cylinder,
  a rope drum and a boom that slides out. The ball has 18 steel spikes and lies in a steel ring.
- **Power look** (`DemolisherRig`, D113): the arm goes up and a narrow boom slides 1.5 m out of it. The ball hangs from its tip on a thin
  steel rope. The arm turns a little before the ball and pulls it, with a thin trail of a quarter turn. The body leans only 1.5° away
  from the ball. A hit has a flash, 14 sparks, panels and a small camera shake. At the end the boom slides in and the ball falls into the ring.

## Gladiator (`gladiator`) — built

A rusty hot rod with a blade on each side. Role: damage while it drives past (D093, D094).

- **Power: Blades.** A warning of 0.3 s, then the blades are out for 4 s. Each truck beside Gladiator loses 5% of its maximum HP,
  one time each second and 3 times at most. The blades push nobody. Cooldown 14 s.
- **Limits:** the reach is 1.2 m from the outer side of the tires. A stun or a freeze stops the power. A stop in the warning gives a
  cooldown of 7 s.
- **Weakness:** the front and the rear have no blades, and the player must drive close to the target.
- **Tuning:** the values of Junkburner, with 18600 N for each rear wheel and 33 m/s.
- **Look** (`gladiator-geometry.ts`): an old rusty coupe with a tall round cabin at the rear and a sloped tail with round
  fenders. Two curved iron bars go from the roof to the rear bumper. A long open V engine with three intakes and six thick pipes is between
  the cabin and a tall bronze grille that has a T opening. A small iron wedge without spikes is below the grille. It has thick
  tires with two rows of blocks. One row is half a block behind the other, with a groove between them. Each rim is bronze with eight spokes and a blunt spike. The bronze is a
  dark share of `volt`. One narrow curved steel blade with a bright edge is on each side. It ends in a long point at the rear.
- **Power look** (`GladiatorRig`): the blades shake and throw sparks, then swing out in 0.1 s on two bars. A light runs
  along each edge, and a short trail follows each point. A cut shows a bright line on the target, long sparks and one part in the color of the target.

## Truck Detail Ideas

These are ideas of the dev. Idea 4 is built on Mammoth with horizontal pipes. Hades gets the version with pipes that
bend up. Idea 3 is built on Hades, on the front edge of the heat shield. The dev removed the roof lamps of
Hornet (D087). Idea 5 is built on Bully (D089). The dev keeps ideas 1 and 2 for the next trucks.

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

`src/sim/powers/update-powers.ts` has all powers, and `ignite.ts` has the fire of Hades. `spikes.ts`, `plow.ts` and `sting.ts` change the damage of a hit in `resolve-hits.ts`. `warned-power.ts` has the warning of `spikes.ts` and `plow.ts`. `wrecking-ball.ts` has the path and the hits of the ball. `sting.ts` also has the dash of Hornet. The numbers are in the power field of each file in
`src/data/trucks/`.

- **Timers.** `powerTicks` counts the load (Thunder, Stampede), the charge and then the launch (Full Send), or the active
  time (Cryo, and Ignite, Hidden Spikes, Plow and Wrecking Ball with their telegraph). For Sting, it counts the time of the bonus, and the dash is its first part.
- **Full Send.** `full-send.ts` has the charge, the launch and the overspeed. `launchX` and `launchZ` keep the direction
  from the launch until the truck is at its usual top speed again. The boost gives no start impulse in this time.
- **Status.** `slowTicks` and `slowShare` scale the engine force and the top speed. The largest share wins.
  `chillTicks`, `frozenTicks` and `freezeImmuneTicks` are for Cryo. `frozenBy` is the id of the Frost that made the freeze, for Shatter. A frozen truck gets neutral commands.
  `fireTicks` and `fireOwner` are the one fire of a truck, and `fireDealt` counts its damage for the owner. The spread
  reads the fires from before the tick, so the order of the hits does not change the result.
- **Trails.** `SimState.trails` is a pool of 64 segments. Cryo drops a segment each 0.2 s. A new segment
  replaces the oldest when the pool is full. A truck is immune to its own trail.
- **Look.** `PowerView` shows a hex ring in the colors of the type while the power is on, and a release ring. It shows no icon above a truck (D084). `PowerParticles` adds blocks
  (`render.json` `powerParticles`), and each kind moves in its own way. Frost: large slow vapor creeps
  out along the floor from the truck, the trail and a frozen truck, and a cold wave goes out at the start. The vapor
  has no glow, so that it does not look like neon. The ring of Frost is see-through (opacity 0.35). A trail has no floor
  shape: only vapor rises from it.
- **Active look.** Each type adds its own effect to the load ring while the power is on. `TruckView` shows glow
  meshes from `power-glow-geometry.ts`. `PowerParticles` takes the `TruckView` and spawns blocks at model points.
  - Junkburner: `JunkburnerRig` moves the jet, the blades and the flame. The flame is long and thin with a pale center,
    so that it does not look like the wide fire of Hades. The launch leaves 2 dark scorch lines on the floor for 3 s. The
    camera of the player zooms out by 4%. In the cooldown the nozzle becomes dark. When the power is ready, the jet
    coughs one small flame.
  - Frost: a bright fin grows 30% larger than the ice fin, and the gills pulse cyan. Ice shards fall from the fin, and
    cold mist comes from the mouth.
  - Mammoth (`MammothRig`, D076): at the start, the trunk lifts, the eyes flash and two steam bursts come from the front.
    While the power is loaded, the ridge is 0.2 m higher and the tusks glow from the base to the tip as the time passes.
    The truck stomps 2 times per second, and each stomp makes a dust ring and a body dip of 0.05 m. In the last second it
    stomps 4 times per second and the tusks flicker. At a hit, the tusks move 0.3 m forward and flash, a dust ring grows
    to the radius of the push, and 12 dirt chunks fly in the direction of the target. Without a hit, one steam puff comes
    out, the trunk drops and the glow fades in 0.3 s. The body dip is only in the render.
- **Status look.** No truck has a status icon (D084). A frozen truck has ice-white paint. A chilled or slowed truck has
  pale paint. Small amber bolts jump around a stunned truck, and flames burn on a burning truck. These looks
  are only in `render/`.
- **Garage.** A drag with the right mouse button, or two fingers (D111), turns the garage truck (`garage.json` `dragRadPerPixel`), and the
  truck stops its own turn during the drag. A right click without a move stops or starts the turn. Each 5 s (longer for Ignite, Hidden Spikes, Plow, Wrecking Ball and Sting, because they show their real time) the garage truck shows its load ring, a trail behind it and its release (`garage.json` `demo`). The setup
  shows the power name, its text, the cooldown, the top speed and the mass.
- **HUD.** A power bar under the nitro bar fills in the cooldown. The text shows only the states.

## Open Questions

- Do names such as Thunder need a different look, so that they do not resemble a protected character?
- Can a stunned truck keep a loaded power? Now the load time continues during a stun.
