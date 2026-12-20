---
paths:
  - "src/render/**"
  - "src/debug/**"
---

# Rendering Rules

The reasons and the pipeline are in `docs/game/rendering.md`.

- Read the sim state and interpolate with `alpha`. Never write to the sim state.
- Render at `ART_W`×`ART_H`. Only the last step scales, by an integer, with nearest filtering.
- No `antialias`, no MSAA, no mipmaps, no anisotropy, no `LinearFilter`. Each texture uses `NearestFilter`.
- The camera is orthographic, its rotation is fixed, and it snaps to the texel grid. The last step applies the sub-pixel offset.
- Screen shake, particles and decals move in whole art pixels.
- Colors come from the palette ramps. Do not write a hexadecimal color in code or in a shader.
- Dither only the sky, the fog and the smoke.
- Use `InstancedMesh` for objects that occur many times. Merge the static arena meshes. The limit is 250 draw calls.
- No `new` in `draw()`. Keep scratch objects as fields of the class or as module constants.
- Each class that creates a geometry, material, texture or render target has a `dispose()` that frees it.
- Hitstop and slow motion change only the presentation. They never pause the sim.
- Visual randomness uses `Math.random`, never the generator of the sim.
- Debug code stays behind `import.meta.env.DEV`.
