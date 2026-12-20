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

1. **Scene pass.** Render into a target of 480×270 (`ART_W`×`ART_H`) with `NearestFilter`, no MSAA and a depth texture.
   Get the normals from a second output or a second pass.
2. **Outline pass** at the art resolution.
3. **Atmosphere pass.** Height fog, then light shafts, then a bloom of the emissive surfaces.
4. **Palette pass.** Color grade, quantize to the palette, and apply a Bayer 4×4 dither only in gradients.
5. **Upscale.** Scale by an integer with nearest filtering. Apply the sub-pixel offset of the camera here. Fill the
   remainder with bars.
6. **Overlay.** Draw name tags, HP bars and damage numbers on a 2D canvas of 480×270 in a pixel font, with the same scale.

480×270 multiplied by 4 is 1920×1080.

**Start point.** Phase 1 uses the Three.js addon `RenderPixelatedPass`, which has depth and normal edges
(`depthEdgeStrength` 0.4, `normalEdgeStrength` 0.3). Phase 2 replaces it with our own scene pass, because we need
outlines in palette colors, an ID for each material, and access to the depth and the normals.

## Outlines

We use the method of t3ssel8r, which David Holland documents:

- Find edges in the depth texture and in the normal texture.
- Read only the texels above, below, left and right. Then lines stay 1 px wide.
- Depth gives silhouettes. Normals give edge highlights.
- The cross product of adjacent normals finds convex edges.

Rules:

- A silhouette has the darkest palette color, or one ramp step darker than the fill. Never pure black.
- A convex highlight is one ramp step lighter, and only on surfaces that face the main light.
- Trucks have a 1 px silhouette against everything. Edges between ground and ground have no line.

The shader parameters depend on the model. Look at each new model in the arena. Low-poly models with clear outer edges
work best.

## Camera

- `OrthographicCamera`, pitch approximately 35–40° below the horizontal, yaw approximately 45°. Both are tuning values
  in `src/data/camera.json`.
- The rotation is fixed, because snapping corrects only translation.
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

The example shows the math. The real code reuses scratch objects.

- **Zoom.** Change the size of the frustum and calculate `texel` again in each frame. A pulse of 0.15–0.3 s shimmers,
  and the player sees it as impact energy. Do not stay in a different zoom for a long time.
- **Shake.** An extra offset in whole art pixels, after the snap.
- The behavior of the camera in a match is in [game-design.md](./game-design.md).

## Light and Materials

- Toon materials (`MeshToonMaterial`, or a patch of `MeshLambertMaterial`) with a gradient map of 3–4 steps.
- Each material has a highlight, a middle and a shadow color from the palette.
- One directional light, the dusk sun, with a 1024 shadow map and hard shadows (`shadow.radius = 0`).
- Six dynamic point or spot lights at most, for lamps and fires. Neon signs are unlit colors that go into the bloom.

## Atmosphere

| Effect                   | Implementation                                                                                              |
| ------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Height fog               | Get the world Y from the depth: `smoothstep(fogTop, fogBottom, worldY) * distanceFactor`                    |
| Light shafts             | v1: additive instanced quads along the light. A raymarch of the shadow map is possible later, but expensive |
| Bloom                    | A blur at the art resolution, before the palette pass                                                       |
| Ash and embers           | `InstancedMesh` of quads of 1–2 art pixels that move with the wind                                          |
| Dust and smoke           | Instanced billboards. Alpha has 3 steps through a Bayer discard, so no blending and no sorting              |
| Tire tracks              | Ring buffer of approximately 2,000 quads that fade in 3 dithered steps                                      |
| Silhouette through walls | Render hidden trucks again with `GreaterDepth`, a flat team color and a 50% dither                          |

## Palette

- The palette is in `src/data/palettes/dusk.json`, as named ramps. The base is **Endesga 32** from Lospec.
- The target is the 28-color palette "Dusk Junkyard": rust and brown, the blue-grays `#262b44`, `#3a4466` and `#5a6988`,
  one cyan ramp for neon and headlights, `#f77622`, `#feae34` and `#fee761` for fire and sunset, and two greens,
  `#265c42` and `#193c3e`. Phase 2 completes it.
- The palette pass uses a 3D lookup texture of 32³. An offline script maps each RGB value to the nearest palette color
  in OKLab. The shader adds the Bayer threshold before the lookup.
- Dither only the sky, the fog and the smoke, with a strength of approximately 0.3. A dither of the full scene is noisy
  at this resolution. The UI has no dither.
- The theme is a rusted junkyard at dusk. A different theme is mostly a different lookup texture.

## Shimmer Checklist

- [ ] Only integer upscale.
- [ ] No mipmaps and no anisotropy. One texel for each art pixel at most.
- [ ] Particles and decals are on whole art pixels.
- [ ] `setPixelRatio(1)` applies to the low-resolution target only.
- [ ] The camera rotation did not change.

## Models

All candidates are low-poly. **Verify each license before you add a file.** The model lists come from the first
research and can be old.

| Need                              | Candidate                                                                     | License          |
| --------------------------------- | ----------------------------------------------------------------------------- | ---------------- |
| Monster truck                     | Kenney Toy Car Kit, or RGSDev "Free Low Poly Vehicles Pack" (separate wheels) | CC0              |
| Junk cars, wheels, debris         | Kenney Car Kit 3.1, Quaternius Cars                                           | CC0              |
| Barrels, tents, flags, start arch | Kenney Racing Kit                                                             | CC0              |
| Other props, signs, fences        | Poly Pizza, Kenney, Quaternius                                                | Check each model |
| Textures (few)                    | ambientCG                                                                     | CC0              |
| Pixel fonts                       | Kenney fonts                                                                  | Check each file  |

Build the arena from simple shapes or from data. That is faster than a match of different kits, and the silhouettes are clear.

## References

- Three.js example `webgl_postprocessing_pixel`
- David Holland, "3D Pixel Art Rendering"
- `Robert-K/godot-3d-pixel-art` and `bababuyyy/unity-isometric-pixel-pipeline`. Read the logic, do not copy the code.
- Maxime Heckel, article on dithering and retro shading
