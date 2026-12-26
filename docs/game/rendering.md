# Rendering

The game is real 3D at a low resolution that looks like pixel art. This document gives the pipeline, the reasons and the
start values. The short rules are in `.claude/rules/rendering.md`.

## Decision: low-resolution 3D

Trucks flip, roll, compress their suspension and lose parts. Thus, we need a real 3D pipeline.

| Approach                  | Flips and rolls      | Dynamic light and fog | Asset cost | Verdict                            |
| ------------------------- | -------------------- | --------------------- | ---------- | ---------------------------------- |
| **Low-res 3D (Three.js)** | yes                  | yes                   | low        | **Selected**                       |
| Sprite stacking (ply2d)   | poor (yaw only)      | baked or cel only     | medium     | Possible for the menu only         |
| Pre-rendered sprites      | many angles × states | baked                 | very high  | No                                 |
| Voxels (MagicaVoxel)      | yes                  | yes                   | medium     | Props only, the outlines are noisy |

We use `WebGLRenderer`. WebGPU is a possible later path, not a v1 dependency.

## Pipeline

`Renderer.drawPixelated` draws these passes in this order. The passes are in `src/render/passes/`.

1. **Reflection.** `ReflectionPass` draws the scene upside down, without the floor and the tracks. The floor reads it.
2. **Scene.** `ScenePass` draws all lit objects one time into two textures with `NearestFilter` and no MSAA. The first has
   the color, and its alpha is the strength of the bloom. The second has the surface data: the normal, the surface ID and
   the distance from the camera.
3. **Outline.** `OutlinePass` adds silhouettes and highlights from the surface data.
4. **Fog.** `FogPass` adds the low fog. Its target shares the depth of the scene pass.
5. **Effects.** Flames, smoke, rain and light on the floor draw now, so they get no outlines.
6. **Bloom.** `BloomPass` blurs the emissive surfaces at the art resolution.
7. **Palette.** `PalettePass` adds the bloom and changes each pixel to the nearest palette color (D041). No pass after it
   can make a new color.
8. **Upscale.** `UpscalePass` crops the border, applies the sub-pixel offset and scales by an integer to the canvas.

Phase 4 adds the overlay: name tags, HP bars and damage numbers in a pixel font, with the same scale. The names are in
`truck-names.ts`: a canvas over the scene, because text in the scene does not stay on whole pixels.

The graffiti callouts of the strikes are not in the pipeline (D095). `StrikePaint` draws them on a second 480×270 canvas over the
scene, with the same integer scale. Its colors come from the ramps of the arena palette, and no pixel is half transparent. It
bakes the pictures during the countdown, one in each tick. The callout is in the bottom left corner, above the map and the
speedometer, at 70% of the size in the spec (`CALLOUT_SIZE`). On a touch screen it is above the steer arrows. If a font does not
load, the callout uses a fallback font. The arrows to the nearest trucks (`TruckPointers`, D112) use the same kind of canvas.

The art resolution is 480×270 (`ART_W`×`ART_H`). 480×270 multiplied by 4 is 1920×1080. F3 turns the pipeline off or on.

**Layers** (`src/render/layers.ts`). A lit, opaque object is in `SURFACE_LAYER` and uses a material from
`SurfaceMaterials`, because it must write the surface data. Each other object is in `EFFECT_LAYER`.

## Outlines

`outline.frag` uses the method of t3ssel8r, which David Holland documents:

- Find edges in the distance and in the normals of the surface data.
- Read only the texels above, below, left and right. Then lines stay 1 px wide.
- Depth gives silhouettes. Normals give edge highlights.
- The cross product of adjacent normals finds convex edges.

Rules:

- A silhouette of a truck has the darkest violet (D026). Arena and props have a different dark palette color. Never pure black.
- A convex highlight is lighter than its surface, and only on surfaces that face the sun.
- Neon stays bright on an edge.
- Trucks have a 1 px silhouette against everything. Edges between ground and ground have no line.

The shader parameters depend on the model. Look at each new model in the arena. Low-poly models with clear outer edges
work best.

## Camera

- `OrthographicCamera`, pitch approximately 35–40° below the horizontal, yaw approximately 45°. Both are tuning values
  in `src/data/camera.json`.
- The rotation is fixed, because snapping corrects only translation.
- The view height goes from `viewHeight` to `fastViewHeight` with the speed (D031). It changes slowly and then rests,
  because static edges can shimmer while the size of a texel changes.
- **Why orthographic?** In an orthographic projection, an offset in the world gives the same offset on the screen at
  each depth. Thus, a grid can remove pixel shimmer. In a perspective projection, it cannot.

**Snap and sub-pixel offset:**

1. Move the camera to a grid that is aligned with the view and has the size of one texel. This removes the shimmer, but
   the movement is not smooth.
2. Move the final image by the snap error. This makes the movement smooth again.
3. Render the target 2 px larger on each side, so that the offset never shows an edge.

```ts
const texel = (cam.top - cam.bottom) / ART_H; // world units for each art pixel
const p = camRig.position.clone().applyQuaternion(invCamRot); // to camera space
const sx = Math.round(p.x / texel) * texel;
const sy = Math.round(p.y / texel) * texel;
const errX = (p.x - sx) / texel; // in art pixels, |err| <= 0.5
const errY = (p.y - sy) / texel;
cam.position.copy(new Vector3(sx, sy, p.z).applyQuaternion(camRot));
upscalePass.uniforms.uSubpixel.value.set(errX, errY);
```

The example shows the math. The real code is in `src/render/follow-camera.ts`, and it reuses scratch objects.

**Near and far.** The camera calculates a small range around the visible floor, plus 12 m on each side.

- **Zoom.** Change the size of the frustum and calculate `texel` again in each frame. A pulse of 0.15–0.3 s shimmers,
  and the player sees it as impact energy. Do not stay in a different zoom for a long time.
- **Shake.** An extra offset in whole art pixels, after the snap.
- The behavior of the camera in a match is in [game-design.md](./game-design.md).

## Light and Materials

- `SurfaceMaterials` makes the materials of the trucks, the arena and the props. All are `MeshToonMaterial` with flat steps.
- A surface with a neon color of the palette emits light and goes into the bloom.
- The arena gets no sun on faces that look away from it, because the shadow map is too coarse there.
- One directional light, a cold moon, with a 1024 shadow map and hard shadows.
- **Light budget.** There are always six point lights. `LightBudget` gives four to the lamps nearest to the player, and two
  to the nearest truck rears. Never change the number or the visibility of the lights, because all materials compile again.
- **Cloud shadows** (`clouds`). Large noise areas move slowly and make all lit surfaces darker in two steps. The time is
  the time of the sim.

**Cyan against magenta** (D026). The sun has a share of cyan (`light.sunCyanShare`). A magenta light without a shadow comes
from the opposite side. Its direction is horizontal, so it lights the trucks and the walls, but not the floor.

## Floor

`Ground` (`ground.ts`, `ground.frag`) patches the material of the floor (D072). The shader selects a tone of an `environment`
ramp for each pixel. The noise is in world space, so nothing repeats. The grains are on a grid of 18/270 m that agrees with
the camera grid. The look and its sizes are in `floor` in `src/data/arena-props/`: `dirt` (ruts, mounds, lanes, the painted
bank), `asphalt` (bays, arrows, letters, patches, cracks, islands, sidewalk) and `scrap` (dirt, rust, oil, metal). Light below
0.85 moves the tone down by one, and below 0.35 by two. Lamps add light on top. The puddles are in `src/data/weather/`.

- **Puddles** (`wetFloor`). Noise in world space selects the wet areas, which are a little darker. They show the
  reflection picture. Each pair of pixel rows moves to the side by whole pixels, and short dashes are missing. The
  pattern uses the grid of the camera, so it stays on the ground.

A strength, darkness or intensity of 0 removes an effect. This is also correct for the groups of `render.json`.

## Weather

Each weather is one file in `src/data/weather/`: `sunny.json` (the default), `rain.json` (D043) and
`night.json` (D117). The player selects it in the setup list, and the garage shows it immediately. It has the values for
light, exposure, bloom, fog, rain, lamps, shafts, clouds, puddles, the light of the trucks on the floor, and the tone of the
ground. All files have the same groups, so a change of the weather replaces all of them. `src/render/weather.ts` does it in
place, because the renderer keeps the groups. `ground.toneShift` moves the tones of the ground, and
`ground.obstacleBrightness` changes the walls, the ramps and the props. `arena-overrides.json` changes single values for one
arena.

To add a weather, add a file and its name in `weather.ts`, in `setup-store.ts` and in `MatchSetup.tsx`. The folder "weather" of the tuning panel then shows it.
A change of the weather there removes the changes that you made with the sliders.

## Atmosphere

| Effect                   | Implementation                                                                                  |
| ------------------------ | ----------------------------------------------------------------------------------------------- |
| Low fog                  | World position from the distance. Moving banks near the floor, and no fog near the player       |
| Light shafts             | Additive instanced quads below the lamps                                                        |
| Bloom                    | A blur at the art resolution, before the palette pass                                           |
| Rain (D040)              | Instanced streaks and splashes around the camera. The GPU moves them (`src/render/rain.ts`)     |
| Smoke                    | Instanced billboards                                                                            |
| Tire tracks              | Ring buffer of 2,000 quads that fade in 3 dithered steps (`src/render/tire-tracks.ts`)          |
| Silhouette through walls | `HiddenMaterial` draws the truck again with `GreaterDepth`, in one flat color with a 50% dither |

## Arena and Props

The arena is neutral (D040). `src/data/arena-props/junkyard.json` gives the places of the lamps, the cables, the fence, the
cars, the barrels, the tires and the signs. The sim does not read this file, so a prop can stand only where a truck cannot
drive. Some lamps hang on cables high above the arena, because the camera does not show lamps behind the walls from the
center (D042). `prop-geometry.ts` makes the shapes, and `PropsView` draws one instanced mesh for each type.

The menu selects the arena (D067). The Stadium has `stadium.json` in `src/data/arenas/` and in `src/data/arena-props/`
(stands, a big screen
and four light towers behind the wall), and it uses the palette `dirt-day.json`. `src/game/arenas.ts` gives
the three data files and the palette for an arena id. The renderer gets them as an `ArenaScene`.

The Parking is a rectangle of 141.6×88.9 m (`halfLength`). It has a mall behind the two far walls, trees, hedges and parked cars.
Its lamps stand on posts (`lampHeight`), and the sim has a small block at each foot. The Junkyard has scrap piles, two cranes
and a car press behind the fence. `fence` and `cables` are optional in the prop data.

The obstacles inside the arenas are in `src/data/arenas/` (D073). `obstacle-geometry.ts` makes their shapes from the `look`
of each ramp and block, and `ArenaView` merges the static ones. `MovablesView` draws the cars, the light objects and the
plate of the crusher as instanced meshes. A crushed car uses a second mesh.

`ArenaView` also draws the fire pits and the spike walls (D101). `PitFires` makes the flames of a pit with the blocks of
`WreckFire`, and a truck that burns from a pit uses the same fire. The values are in `pitFire` in `render.json`.
`BarrelsView` draws the explosive barrels (D103) as three instanced meshes: normal, bright for the blink, and
the danger stripes on the ground. The stripes disappear when the barrel leaves its first place. The explosion uses
`WreckFire` with the values in `barrelFire`, and shakes the picture near the player (`explosionShakeMeters` in `camera.json`).

`MoversView` draws the wrecking ball with its crane, the shuttle buses, the sweepers and the bumpers (D105). It uses the
`moverPose` of the sim. `createLitter` makes the flat scraps on the ground as one mesh, from `litter` in the prop data.

The Stadium is round (`round` in `ArenaData`). `roundArenaProfile` and `revolveProfile` in `src/lib/round-arena.ts` make a
height profile (valley, flat ring, parabolic bank, wall) and revolve it. `ArenaView` makes one mesh for the
ground, the bank and the wall from it, and `GroundLight` follows the same profile. The sim builds its collider from the same profile (`src/sim/arena.ts`).

## Palette

- The palette is in `src/data/palettes/neon-night.json`, as 14 named ramps with 37 colors (D020). We selected the colors
  ourselves, after the two neon pictures in [truck-look.md](./truck-look.md).
- `ink`, `navy` and the darkest `violet` are for the ground and the night. `violet` is the body of the truck. `cyan` and
  `magenta` are the neon colors, and `acid` is a small green accent. `volt` (amber and strong yellow) is the Thunder accent, and it glows. `blue` is the Thunder body (D058). `blood` (four red tones) is the dark red of Hades, and its two middle tones glow. `bone` is for the Mammoth tusks (D059). `teal` is only for obstacles (D077). `hazard` (two oranges) is the accent of Mammoth and Hades, and its light tone glows (D060). Hades uses `hazard`, `blood`, `volt` and `brown` (D075). `brown` is the Mammoth body, and it does not glow (D062). `chrome`
  is for metal and light.
- Sparks and the fire of a wreck use `volt` and `hazard`. Metal scraps go from `chrome` to `brown` (D085).
- The palette pass uses two 3D lookup textures of 32³ (D072): one with `ramps` for the trucks, and one that also has
  `environment` for the ground, the arena and the props. `createPaletteLookup` makes them at the start. Each cell has the
  nearest palette color in OKLab, and each palette color has its own cell.
- The dither is in the shaders of the effects that have a gradient: fog, light shafts and light on the floor (D033). The
  palette pass has no dither, because a dither of the full scene is noisy at this resolution. The UI has no dither.
- The theme is an arcane cyberpunk arena. A different theme is mostly a different lookup texture.
- Each arena has its own palette file (D067). `dirt-day.json` keeps all ramp names, so the code does not change. It
  recolors `ink`, `navy`, the darkest `violet` and `chrome`. The UI always uses `neon-night`.
  Each file also has `environment` (ramps from dark to light), `structure` (wall, cap, obstacle) and `rim` (the side light).

## Shimmer Checklist

- [ ] Only integer upscale.
- [ ] No mipmaps and no anisotropy. One texel for each art pixel at most.
- [ ] Particles and decals are on whole art pixels.
- [ ] `setPixelRatio(1)` applies to the low-resolution target only.
- [ ] The camera rotation did not change.

## Models

All candidates are low-poly. **Verify each license before you add a file.** The model lists come from the first
research and can be old.

| Need                              | Candidate                                                                | License          |
| --------------------------------- | ------------------------------------------------------------------------ | ---------------- |
| Monster truck                     | Our own code and paint maps, see [truck-look.md](./truck-look.md) (D018) | Our own          |
| Junk cars, wheels, debris         | Kenney Car Kit 3.1, Quaternius Cars                                      | CC0              |
| Barrels, tents, flags, start arch | Kenney Racing Kit                                                        | CC0              |
| Other props, signs, fences        | Poly Pizza, Kenney, Quaternius                                           | Check each model |
| Textures (few)                    | ambientCG                                                                | CC0              |
| Pixel fonts                       | Kenney fonts                                                             | Check each file  |

Build the arena from simple shapes or from data. That is faster than a match of different kits, and the silhouettes are clear.

## References

- Three.js example `webgl_postprocessing_pixel`
- David Holland, "3D Pixel Art Rendering"
- `Robert-K/godot-3d-pixel-art` and `bababuyyy/unity-isometric-pixel-pipeline`. Read the logic, do not copy the code.
- Maxime Heckel, article on dithering and retro shading
