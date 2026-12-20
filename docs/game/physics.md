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

| Parameter                       | Start value                                      |
| ------------------------------- | ------------------------------------------------ |
| Half size of the chassis        | 1.1 × 0.45 × 1.9 m                               |
| Wheel radius                    | 0.8 m                                            |
| Suspension rest length, travel  | 0.7 m, 0.6 m                                     |
| Suspension stiffness            | 25–35 (soft)                                     |
| Compression, relaxation damping | 2.5, 3.5                                         |
| Friction slip                   | 3.0 front, 2.5 rear                              |
| Side friction stiffness         | 0.8, with handbrake 0.35                         |
| Engine force                    | 9,000 N for each rear wheel, ×1.6 with boost     |
| Maximum steer                   | 0.55 rad, 3 rad/s at most, 40% less above 20 m/s |
| Gravity scale                   | 1.6                                              |

**Center of mass.** Rapier calculates it from the colliders. Add a small heavy collider low in the chassis, or use
`setAdditionalMassProperties`. A low center of mass and a tall body give much tilt without constant rollovers.

## Arcade Assists

The assists are in `src/sim/vehicle/assists.ts` and run each tick.

- **Air control.** When no wheel touches, apply torque from steer and throttle (pitch ±4,000 N·m, yaw ±3,000 N·m). Add
  a weak torque toward upright, so that most jumps land on the wheels.
- **Self-right.** When `up · worldUp` is less than 0.3 and the speed is less than 2 m/s for 1.5 s, lift and turn the
  truck. A key does the same with a cooldown of 3 s.
- **Downforce.** When all wheels touch, apply `F = k · v²` with `k` approximately 4.
- **Boost.** More engine force, a small impulse at the start, and a meter that empties.
- **Jump** (optional). An upward impulse of `mass × 6 m/s` when 3 or more wheels touch, with a cooldown.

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

A hit against a wall does 0.15 of the formula to the truck, when the speed is more than 12 m/s.

### Crush from above

A crush needs all three conditions:

1. The lowest point of the attacker is above the roof of the defender minus 0.2 m.
2. The vertical velocity of the attacker before the step is less than −4 m/s.
3. The contact normal has `|y| > 0.6`, or `wheelGroundObject(i)` returns the collider of the defender. The wheel on the
   roof is the most reliable signal.

After a crush, the same pair has no damage for 0.4 s. Without this time, one landing applies the damage many times.

### Parts

- Bumper, hood, doors and wheels have their own HP. Damage goes to the part that is nearest to the contact point.
- At 0 HP, the part becomes a body with the velocity of the truck. It disappears after 8 s.
- A lost wheel keeps its index. Set its friction slip to 0.3 and its stiffness to 5, so that the truck limps.
- Smoke starts at 50% HP, black smoke at 25%, and fire with damage at 10%.

### Props

- Junk cars are heavy dynamic bodies. The limit is 40 active debris bodies.
- A crushable car changes to a flat mesh and a collider with half the height.
- Barrels and tires are light. An explosive barrel gives a radial impulse.
- The static arena has its own collision group. Debris almost does not push trucks.

## Visual Physics

Ragdolls (stick figures of 6–10 points) are in `src/render/fx/`, not in the sim. They have no influence on the match.

## Debug

`world.debugRender()` returns the lines of all colliders. F2 shows them.

## Open Questions

- It is not verified that a vehicle controller continues after `World.restoreSnapshot()`. It is probably necessary to
  create it again on the restored chassis. Phase 5 tests this.
