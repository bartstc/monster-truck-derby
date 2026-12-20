---
title: Render Pass
category: Presentation
layer: render/passes/
composedWith: data-file
---

## Render Pass

A full-screen step of the pixel pipeline: outlines, fog, bloom, palette, upscale. The order of the passes and the reasons for it are in `docs/game/rendering.md`.

### Constraints

- All passes before the upscale pass work at the art resolution (`ART_W` × `ART_H`, plus the 2 px border for the sub-pixel offset). Never use the size of the window.
- Each render target uses `NearestFilter`, no mipmaps and `samples: 0`.
- Only the palette pass writes final colors, and it writes only palette colors. A pass that adds a color gets it from the palette, not from a literal.
- Dither only skies, fog and smoke.
- Make the material, the targets and the vectors in the constructor. `render()` allocates nothing.
- A pass reads the interpolated view of the sim. It never changes the sim state and never decides a game rule.
- `dispose()` releases each target, material and geometry that the pass made.
- Put the values that you tune in a data file, and connect them to lil-gui in `src/debug/`.
- The time budget is approximately 1.5 ms for each pass.

### Example

```ts
// src/render/passes/fog-pass.ts
import { Color, ShaderMaterial, type Texture, type WebGLRenderer } from "three";
import { FullScreenQuad, Pass } from "three/addons/postprocessing/Pass.js";

import fragmentShader from "./fog.frag?raw";
import vertexShader from "./full-screen.vert?raw";

interface FogOptions {
  color: string;
  top: number;
  bottom: number;
}

export class FogPass extends Pass {
  private readonly material: ShaderMaterial;
  private readonly quad: FullScreenQuad;

  constructor(depth: Texture, options: FogOptions) {
    super();
    this.material = new ShaderMaterial({
      uniforms: {
        uScene: { value: null },
        uDepth: { value: depth },
        uColor: { value: new Color(options.color) },
        uTop: { value: options.top },
        uBottom: { value: options.bottom },
      },
      vertexShader,
      fragmentShader,
    });
    this.quad = new FullScreenQuad(this.material);
  }

  override render(
    renderer: WebGLRenderer,
    writeBuffer: Parameters<Pass["render"]>[1],
    readBuffer: Parameters<Pass["render"]>[2]
  ): void {
    this.material.uniforms.uScene.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  override dispose(): void {
    this.material.dispose();
    this.quad.dispose();
  }
}
```
