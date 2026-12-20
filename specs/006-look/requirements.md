---
schema_version: 1
id: 006-look
artifact: requirements
status: approved
author: bartstc
created: 2026-12-20
last_updated: 2026-12-20
---

# Look — Requirements

## 1. Goal & Context

Phase 2 of the [roadmap](../../docs/game/roadmap.md): the arena gets its atmosphere. Now it has only flat boxes under a plain light, and an addon of Three.js draws the outlines. The dev wants a rainy night with the mood of [palette-neon-rain.png](../../docs/game/references/palette-neon-rain.png), but the arena must not copy the cyberpunk style. It stays neutral, because the trucks have the neon and later truck types have other styles. The dev judges the look in the build. The pipeline and its reasons are in [rendering.md](../../docs/game/rendering.md).

## 2. Requirements

- **R1**: WHEN a match runs, THE SYSTEM SHALL show a rainy night arena with a dark, wet and neutral ground, and the trucks SHALL have the strongest neon in the picture.
- **R2**: WHILE a match runs, THE SYSTEM SHALL draw falling rain, and small splashes on the ground.
- **R3**: WHILE a match runs, THE SYSTEM SHALL draw a low fog that is denser near the ground and in the distance, and the trucks near the player SHALL stay clear.
- **R4**: WHEN a surface emits light (neon, lamps, flames), THE SYSTEM SHALL draw a soft glow around it.
- **R5**: WHEN a lamp of the arena is in view, THE SYSTEM SHALL draw a visible light shaft below it.
- **R6**: THE SYSTEM SHALL draw silhouettes 1 px wide in a dark palette color and never in pure black, highlights only on edges that face the main light, and no lines between ground and ground.
- **R7**: THE SYSTEM SHALL light the arena and the trucks with flat tones, and the cloud shadows SHALL also darken the trucks, the ramps and the walls.
- **R8**: WHEN an object hides a part of a truck, THE SYSTEM SHALL show this part as a dithered silhouette in one flat color.
- **R9**: THE SYSTEM SHALL show junk cars, barrels, fences, lamps and a few signs from our own code, in the same pixel style as the truck. They SHALL stand only where a truck cannot drive, but lamps can also hang high above the arena.
- **R10**: WHEN the system shows a frame of a match, each pixel of the game picture SHALL have one of the 19 colors of the active palette.
- **R11**: WHILE many trucks are in view, THE SYSTEM SHALL use six dynamic point or spot lights at most.
- **R12**: WHEN the dev changes the strength of an effect in the tuning panel, THE SYSTEM SHALL use it in the next frame, and a strength of 0 SHALL remove the effect.
- **R13**: WHILE the camera moves, THE SYSTEM SHALL show static geometry, fog and dither without shimmer, at 60 fps on an integrated GPU at 1080p.

## 3. Non-Goals / Out of Scope

- Lane lines, chevrons, hexagon grates and glowing curbs on the ground.
- Fire, sparks, debris, damage and their warm colors (Phase 3). A HUD (Phase 4). The sound of the rain (Phase 7).
- Less tire grip on the wet ground, and each other change of the sim or of the golden hash.
- Ash (the rain replaces it), new palette colors, and props that a truck can hit.
- A change of the truck shape, the art resolution (D019) or the camera.
