---
schema_version: 1
id: 005-one-truck
artifact: contract
block: driveTruck, applyAssists
block_type: sim-system
author: bartstc
created: 2026-12-20
last_updated: 2026-12-20
---

# driveTruck and applyAssists — Contract

## 1. Design Problem

The feel of the truck comes from conditional rules that depend on each other (signal 3), and the self-right and the boost have timers and states (signal 1). The order of the steps changes the result and the golden hash.

## 2. Shape

Order in each tick, for each truck in ascending id:

1. Select the command of the truck. If there is none, use a neutral command. A later stun changes the command here.
2. `applyAssists`: boost, self-right, then the drift assist (D035), air control or downforce.
3. `driveTruck`: steer, throttle, brake, grip.
4. `updateVehicle`, with the collision mask of the truck. Then one `world.step` for all trucks, and the copy to the state.

**driveTruck** (truck, command, tuning):

- `speed` is the signed forward speed.
- steer: move the wheel angle toward `-command.steer × maxSteer` at the steer rate. Above the speed limit, `maxSteer` is 40% less. The sign is negative, because +1 is right and a positive angle is left.
- throttle 0: no engine force, and a weak rolling brake, so that the truck stops.
- throttle opposite to `speed`, and `|speed| > standSpeed`: brake on all wheels, no engine force.
- otherwise: rear engine force = `throttle × force × boost × fade`. `fade` goes from 1 to 0 over the last 80% of the top speed (D035). Forward, boost and reverse have their own top speed.
- handbrake: brake on all wheels, no engine force (D025). With the handbrake or an opposite throttle, the friction slip and the rear side stiffness change to the brake values, and steer makes the brake weaker (D035).

**Boost** — fields: `meter` (0..1), `active`:

- inactive → active: boost held, not in reverse (D029), meter > 0, and the key was released since the last use. Apply the start impulse only if the restart time passed. Then a torque lifts the nose during the restart time, while a wheel has contact (D027). While the boost is active, each front wheel in the air gives a side force that follows the steer (D036).
- active → inactive: released or meter 0. Active empties the meter, inactive fills it.

**Self-right** — states: `idle`, `lying`, `righting`:

- idle → lying: `up · worldUp < 0.6` (D028) and speed < 2 m/s. Start a timer.
- lying → idle: a condition is false. lying → righting: the timer is 1.5 s.
- idle or lying → righting: `flip` in the command and the cooldown is over.
- righting → idle: after 0.4 s. The truck rises 1.5 m, keeps its heading, becomes upright, and has no velocity.
- While `righting`, the truck ignores throttle, steer and boost.
- Each `righting` starts the cooldown of 3 s.

**Air control**: no wheel in contact and state `idle` or `lying`. **Downforce**: all wheels in contact.

Start values without a source in the docs, all in `src/data/trucks/default.json`:

| Value                       | Start   | Value              | Start |
| --------------------------- | ------- | ------------------ | ----- |
| Boost duration              | 3 s     | Boost fill time    | 10 s  |
| Boost start, speed increase | 1.5 m/s | Boost restart time | 1 s   |
| `standSpeed`                | 1 m/s   | Rolling brake      | 5     |

Invariants: all timers count ticks and are in the truck state. No allocation. No value comes from outside the parameters.

## 3. Rationale

One file for each system, and flat fields with one state enum. A general state machine or an effect system has no second user yet (D012). The lift moves the body directly, because an impulse does not work reliably next to a wall.

## 4. Open Questions

- None
