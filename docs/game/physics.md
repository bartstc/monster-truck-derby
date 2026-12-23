# Physics and Combat

This document gives the vehicle, the arcade assists, the damage model and the start values. All numbers are start
points from design reasoning, not from measurement. Expect changes in the playtests.

## Decision: Rapier

We use `@dimforge/rapier3d-compat` and not cannon-es. Rapier documents that its WASM build is deterministic across
platforms, and `world.takeSnapshot()` serializes the world. Multiplayer needs both. Rapier also has a vehicle
controller and full support for triangle meshes.

The version is exactly **0.21.0**. Determinism applies only to the same version.

## Vehicle

`DynamicRayCastVehicleController` uses one ray for each wheel. The wheels are not bodies.

```ts
await RAPIER.init();
const world = new RAPIER.World({ x: 0, y: -9.81 * GRAVITY_SCALE, z: 0 });
world.timestep = DT;

const chassis = world.createRigidBody(
  RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setCcdEnabled(true)
);

const vehicle = world.createVehicleController(chassis);
vehicle.indexUpAxis = 1;
vehicle.setIndexForwardAxis = 2; // a setter, the odd name is correct

// Each tick, after the commands:
vehicle.updateVehicle(world.timestep);
world.step(eventQueue);
```

### Start values

The current values are in `src/data/trucks/default.json`. This table gives the first ones. D021 made the truck longer, D022
made it stronger, and D035 changed the grip, the drift and the top speed.

| Parameter                       | Start value                                       |
| ------------------------------- | ------------------------------------------------- |
| Half size of the chassis        | 1.1 × 0.45 × 1.9 m                                |
| Mass                            | 3,000 kg, with 70% of it low in the chassis       |
| Wheel radius                    | 0.8 m                                             |
| Suspension rest length, travel  | 0.7 m, 0.6 m                                      |
| Suspension stiffness            | 25–35 (soft)                                      |
| Compression, relaxation damping | 2.5, 3.5                                          |
| Maximum suspension force        | 40,000 N for each wheel                           |
| Friction slip                   | 5.0 front, 4.6 rear, with handbrake 1.6 rear      |
| Side friction stiffness         | 0.8, with handbrake 0.35 rear                     |
| Brake                           | 150 for each wheel                                |
| Engine force                    | 9,000 N for each rear wheel, ×1.6 with boost      |
| Top speed                       | 25 m/s, 32 m/s with boost, 10 m/s in reverse      |
| Maximum steer                   | 0.6 rad, 4.5 rad/s at most, 40% less above 20 m/s |
| Gravity scale                   | 1.6                                               |

The engine force decreases to zero over the last 80% of the top speed (D035). The top speed is 32 m/s, and 40 m/s with boost. Rapier itself has no limit of the speed.

A temporary script measured these facts with Rapier 0.21.0:

- **Suspension force.** The default limit of Rapier is 6,000 N. With it, a truck of 2,000 kg or more sinks to its
  chassis.
  With 20,000 N, the truck flips at the landing from the ramp. With 40,000 N, it lands on its wheels.
- **Brake.** Space brakes all wheels and stops the engine, also with W held (D025). Without steer, the truck stops from
  22 m/s in 1.8 s. The opposite throttle brakes in the same way.
- **Drift with a brake.** With Space or S and full steer, all tires have less grip and the brake is 80% weaker. From 22 m/s,
  the slide angle reaches 53°, and the speed is 15 m/s after 0.7 s and 10 m/s after 1 s. Without the drift assist, the
  truck turned by approximately 150° and stopped in less than 1 s (D035).
- **Drift in a turn.** A full turn has a slide angle of 18° at most from 22 m/s, and 13° from 12 m/s (D038). Before D035, the slide was
  7° at 22 m/s. A lower friction slip gives either no slide or a spin. A low side friction stiffness (0.15 front, 0.1
  rear) gives a slide that grows with the speed.
- **Top speed.** Without boost, the truck needs 3.3 s to 25 m/s and 5.7 s to 30 m/s. It comes near 32 m/s only after 9 s,
  and the arena is too small for that. With boost, it goes from 22 to 33 m/s in 1.3 s.
- **Coasting.** Without a throttle, `rollingBrake` slows the truck. With 60 for each wheel, it stops from 22 m/s in 4.5 s and
  50 m. With 5, it needed 54 s (D034).
- **Engine force.** With 18,000 N for each rear wheel, the truck goes from 0 to 10 m/s in 0.9 s, and in 0.4 s with boost
  (×1.5). Before, the times were 1.7 s and 0.9 s. With 22,000 N, the boost turns the truck over on its back.
- **Turns.** The grip of the front tires limits a turn, not the wheel angle. A larger angle makes the turn wider (D032).
  With full steer, the path turns by 90° in 0.97 s from 22 m/s and in 0.92 s from 12 m/s. Before D038, it needed 0.83 s.
- **Steer sign.** With +Z forward, a positive wheel angle turns the truck to +X, and this is its left side. A command
  with a positive steer means right, so the sim changes the sign.

**Center of mass.** Rapier calculates it from the colliders. Add a small heavy collider low in the chassis, or use
`setAdditionalMassProperties`. A low center of mass and a tall body give much tilt without constant rollovers.

## Colliders

The wheels of the vehicle are rays, and the chassis is a box. Three more shapes close the gaps (D028). They have no mass,
and on flat ground the truck drives the same as without them.

- **Shell:** a convex hull around the hood, the cabin and the roll cage (`body.shell`). The truck lies on its real roof.
- **Wheels:** one cylinder for each wheel, at the place of the shortest suspension. It stops a tire at a wall or at the
  side of a ramp. Its radius is smaller than the tire (0.65 m of 0.8 m), so that the ray touches the ground first.
  With 0.6 m or less, a tire goes into the side of a ramp.

## Throttle and Brake

The direction keys give only a throttle. When the throttle is opposite to the movement, the sim brakes. When the truck
almost stands, the same throttle drives it in the other direction. The rule is in the sim, so bots get it too. The
keyboard does not use the `brake` field of the command.

## Collision Groups

The arena and the trucks have separate groups, for the colliders and for the rays of the wheels. In a script, a truck
without the truck group in its mask went through another truck and stayed on the ground. Some characters need this
([characters.md](./characters.md)).

## Arcade Assists

The assists are in `src/sim/vehicle/assists.ts` and run each tick.

**Drift assist (D035).** While two or more wheels have contact, a torque guides the slide angle to a target. The target
follows the steer: `turnSine` in a turn, and `brakeSine` with a brake. Damping stops the rotation behind the target. The side
force of the tires also slows a truck that slides, so the throttle gives a part of this speed back (`speedKeep`). With
1.5, a full turn slowly adds speed. With 1.3, it loses speed. The values are in `drift` of the truck data.

**Steer with the nose up (D036).** While the boost is active, each front wheel in the air gives a side force at the front axle
(`airWheelSteerN`). It grows with the speed up to `fastSpeed`. It acts at a right angle to the movement, so it adds no
speed. With boost, the target of the slide is `boostSine`. A slide above `turnSine` gives no more speed back, because a
slalom with boost would then add too much speed. With boost and full steer together, the path turns by 90° in 1.13 s from
22 m/s, in 0.88 s from 12 m/s and in 0.87 s from standstill (D039). Without this force, it needed 1.6–1.75 s.
The force grows over 0.2 s (`airSteerRatePerSecond`), and it stops when the tires touch the ground. With boost, the damping
of the drift slows each change of the slide angle, and it does not start suddenly (D039).

- **Air control.** When no wheel touches, apply torque from steer and throttle (pitch ±4,000 N·m, yaw ±3,000 N·m). Add
  a weak torque toward upright, so that most jumps land on the wheels. Forward throttle lifts the nose (D017).
- **Self-right.** When `up · worldUp` is less than 0.6 (D028) and the speed is less than 2 m/s for 1.5 s, lift and turn the
  truck. The `flip` command does the same with a cooldown of 3 s.
- **Downforce.** When all wheels touch, apply `F = k · v²` with `k` approximately 4.
- **Boost.** More engine force, a small impulse at the start, and a meter that empties. The meter fills slowly again. It does
  not work in reverse (D029).
- **Nose lift** (D027). When the boost starts on the ground, a torque guides the nose to an angle. The target goes back to
  0 in the restart time (1 s). Measured: 19° from standstill, 10° at 22 m/s and 7° at 25 m/s. On a ramp, the nose gets to
  49° at most. The front wheels are off the ground for 0.5–1.1 s, and the truck does not steer in that time. With a
  `noseLiftSine` of 0.6, a truck that steers turned over. One impulse is not safe: 6,000 N·m·s gives 15°, and 8,000
  turns the truck on its rear.

The extra lean of the body (3–6°) is visual. The renderer calculates it from the suspension lengths.

## Damage

Calculate damage from the **relative velocity before the step**. Save the velocities before `world.step()`, and then
handle the events for the start of a collision. The contact forces are less stable.

```ts
const closing = dot(sub(att.vPre, def.vPre), n); // n points from attacker to defender
if (closing < tuning.minClosing) return;

const angle = clamp(dot(att.forward, n), 0, 1); // 1 = hit with the nose
const side = 1 - Math.abs(dot(def.forward, n)); // 1 = hit into the side

let dmg =
  tuning.base *
  detPow(closing - tuning.minClosing, 1.3) * // from sim/math/det.ts, never `**`
  (0.5 + 0.5 * angle) *
  (1 + 0.5 * side) *
  Math.sqrt(massRatio);

const selfDmg = dmg * 0.25 * (1 - angle);
if (isCrush(att, def)) dmg *= tuning.crushMultiplier;
```

A hit against a wall does 0.15 of the formula to the truck, when the speed is more than 12 m/s. From 3 m/s
(`wall.soundMinSpeed`) a slower hit sends `wallHit` with `dmg` 0 for the sound. It does no damage and starts no
cooldown.

A ram pushes the hit truck away from the attacker and a little up: 0.03 m/s for each point of damage, at most 7 m/s
(`knockback` in `combat.json`, D048).

### Crush from above

A crush needs all three conditions:

1. The center of the attacker chassis is above the roof of the defender minus 0.2 m. The lowest point does not work,
   because a wheel that hangs past the edge of the roof is lower than the roof.
2. The vertical velocity of the attacker before the step is less than −4 m/s.
3. The contact normal has `|y| > 0.6`, or `wheelGroundObject(i)` returns the collider of the defender. The wheel on the
   roof is the most reliable signal.

For a crush, the full relative speed counts, with the nose factor 0 and the side factor 1.

After each hit, the same pair has no damage for 0.4 s. Without this time, one landing applies the damage many times. A
ram damages both trucks, and each truck gets its share of the closing speed. The sim reads the contacts with
`world.contactPair` after the step, because the collision events of Rapier need a flag that changes the golden hash.

### Parts

- D044: a truck has one HP value. At 50% HP, 25% HP and at the elimination, panels fly off as a visual
  effect only. The parts have no HP and are not bodies.
- A truck with 0 HP is a wreck: it gets no commands and no assists, and it gets no more damage.
- Below 10% HP the truck burns. The fire gives no damage now (`fire.damagePerSecond` = 0 in `combat.json`, D051).
- At the elimination, the wreck explodes and then burns with dark smoke until the respawn (D046). This is only visual.
- Smoke starts at 50% HP, black smoke at 25%, and fire with damage at 10%.

### Props

The arena data lists the obstacles, and `src/data/obstacles.json` has their values (D073).

- Cars, barrels, tires, shopping carts and the debris (railings, lamp posts, cones, bales and more) are dynamic bodies. The arenas
  have 139 to 159, without the explosive barrels (D105).
- A car is crushed when a wheel or the lower side of a truck is on it. Its collider gets lower (`crush.heightShare`).
- The wheel rays go through the light objects, so a truck pushes them away.
- The crusher gives damage and a push down one time per period to each truck below the plate. The shield reduces it.
- **Traps (D101):** `updateTraps` in `src/sim/obstacles/traps.ts` runs after the crusher. A fire pit is a circle without a
  collider. It gives damage in each tick, and then a short burn. A spike wall uses the `wallHit` events, and gives damage from
  the speed into the wall. The shield reduces both. A repair stops the burn. The values are in `traps` in `obstacles.json`.
- **Explosive barrels (D103):** `updateBarrels` in `src/sim/obstacles/barrels.ts` runs after the traps. The first pass starts and
  counts the fuses. The second pass makes the explosions in the order of the barrels. A barrel is a dynamic body, and a truck
  pushes it away. An exploded barrel keeps its body, but the body is off. Thus, the collider handles stay the same after `Sim.load`.
- **Movers (D105):** `updateMovers` in `src/sim/obstacles/movers.ts` runs after the barrels. `moverPose` calculates the place from
  the match time, so a mover has no state. It has no collider. It gives trucks, debris and barrels at least `pushSpeed` away from it.

## Visual Physics

Ragdolls (stick figures of 6–10 points) are in `src/render/fx/`, not in the sim. They have no influence on the match.

## Debug

`world.debugRender()` returns the lines of all colliders. F2 shows them.

## Open Questions

- It is not verified that a vehicle controller continues after `World.restoreSnapshot()`. It is probably necessary to
  create it again on the restored chassis. Phase 6 tests this.
