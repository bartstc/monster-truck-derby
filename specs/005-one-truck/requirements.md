---
schema_version: 1
id: 005-one-truck
artifact: requirements
status: approved
author: bartstc
created: 2026-12-20
last_updated: 2026-12-20
---

# One Truck — Requirements

## 1. Goal & Context

Phase 1 of the [roadmap](../../docs/game/roadmap.md): one truck that the dev can drive in the browser. The feel of the truck is the largest risk of the game, so the dev must judge it as early as possible. The work has three milestones, and each one ends with a build that the dev plays. All start values are in [physics.md](../../docs/game/physics.md) and become tuning data. The truck code must also be ready for [truck types](../../docs/game/characters.md).

## 2. Requirements

Milestone 1 (drive) is R1–R14. Milestone 2 (look) is R15–R17 and R22–R24. Milestone 3 (rest) is R18–R21.

- **R1**: WHEN the player holds W or ↑, THE SYSTEM SHALL accelerate the truck forward, up to the top speed in the truck data.
- **R2**: WHEN the throttle is opposite to the movement, THE SYSTEM SHALL brake the truck, and SHALL drive it in the direction of the throttle after it almost stands.
- **R3**: WHEN the player holds A, D, ← or →, THE SYSTEM SHALL turn the truck to its own left or right, with the steer rate and the decrease at high speed from the truck data.
- **R4**: WHEN the player holds Space, THE SYSTEM SHALL brake the truck. In a turn, it SHALL let the rear of the truck slide, and SHALL restore the grip after the release.
- **R5**: WHEN the player holds Shift and the boost meter is not empty, THE SYSTEM SHALL increase the engine force and the top speed, and SHALL empty the meter. WHEN boost is not active, THE SYSTEM SHALL fill the meter slowly.
- **R6**: WHEN no wheel touches a surface, THE SYSTEM SHALL pitch the truck from the throttle and yaw it from the steer, and SHALL turn it weakly toward upright.
- **R7**: WHEN the truck lies on its side or roof at low speed for 1.5 s, THE SYSTEM SHALL lift it and put it on its wheels.
- **R8**: WHEN the player presses R and 3 s passed since the last flip, THE SYSTEM SHALL do the same as in R7 at once.
- **R9**: WHEN the truck drives against a wall or over the ramp, THE SYSTEM SHALL keep it in the arena, and it SHALL bounce on its suspension after a jump.
- **R10**: WHEN a match starts, THE SYSTEM SHALL show a truck of simple boxes with 4 wheels, the arena and a hard shadow, and the wheels SHALL follow the suspension, the steer and the speed.
- **R11**: WHILE the truck moves, THE SYSTEM SHALL keep it in view with an orthographic camera that never rotates.
- **R12**: WHEN the dev changes a value in the tuning panel, THE SYSTEM SHALL use it from the next tick, or after the Respawn button for the mass and the sizes. The panel SHALL show the speed and the boost meter.
- **R13**: WHEN the dev presses F2, THE SYSTEM SHALL show or hide the physics lines.
- **R14**: WHEN the sim creates a truck, THE SYSTEM SHALL use the data of its truck type only, and two trucks with different types SHALL be possible in one sim.
- **R15**: WHILE the camera moves, THE SYSTEM SHALL show static geometry without shimmer and with smooth movement.
- **R16**: THE SYSTEM SHALL render through `RenderPixelatedPass` at 480×270 with an integer upscale. WHEN the dev presses F3, THE SYSTEM SHALL turn the pixel pipeline off or on.
- **R17**: WHILE a wheel touches the ground, THE SYSTEM SHALL draw a track behind it that fades in 3 dithered steps.
- **R18**: WHEN the match runs after the first input of the user, THE SYSTEM SHALL play a synthetic engine sound that follows the wheel speed and the throttle.
- **R19**: WHEN the URL contains `seed=<integer>`, THE SYSTEM SHALL store this seed in the sim state.
- **R20**: WHILE the game runs in development, THE SYSTEM SHALL show the frame rate with `stats.js`.
- **R21**: WHEN the same 600 scripted ticks run in Node, THE SYSTEM SHALL give the stored golden hash.
- **R22**: WHEN the renderer shows a truck, THE SYSTEM SHALL draw a detailed monster truck with the parts of [truck-look.md](../../docs/game/truck-look.md). The shape SHALL follow the sizes in the truck data and SHALL NOT change the colliders.
- **R23**: THE SYSTEM SHALL paint the truck with three flat tones for each material and with paint maps from data: neon lines, seams and window reflections. Each color SHALL come from the palette.
- **R24**: WHILE the truck moves, THE SYSTEM SHALL move the axles and the shock absorbers with the suspension, and the spokes SHALL show the spin of the wheels.

## 3. Non-Goals / Out of Scope

- Damage, bots, HUD, pause (Esc), powerups, and the jump (key E). The `jump` and `brake` fields have no effect.
- Powers, an ability key or a second truck type. Only the structure for them is in scope.
- Real models, palette pass, palette outlines, fog, scene dither (Phase 2), free camera (F4), `bots` and `replay` URL parameters, golden hash in browsers, serialization.
