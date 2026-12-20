import { Data3DTexture, type Texture } from "three";

import { type Ramps } from "../paint-map";
import { createPaletteLookup, LOOKUP_SIZE } from "../palette-lookup";

import { FullScreenPass } from "./full-screen-pass";
import fragmentShader from "./palette.frag?raw";

// AIDEV-NOTE: No pass after this one can make a new color. Its target has 8 bits and sRGB values, so that the colors
// stay exact up to the canvas.
/** Adds the bloom, and changes each pixel to the nearest color of the palette. */
export class PalettePass extends FullScreenPass {
  private readonly lookup: Data3DTexture;
  private readonly uniforms;

  constructor(scene: Texture, bloom: Texture, ramps: Ramps) {
    const lookup = new Data3DTexture(
      createPaletteLookup(ramps),
      LOOKUP_SIZE,
      LOOKUP_SIZE,
      LOOKUP_SIZE
    );
    lookup.needsUpdate = true;
    const uniforms = {
      uScene: { value: scene },
      uBloom: { value: bloom },
      uLookup: { value: lookup },
      uBloomStrength: { value: 0 },
      uExposure: { value: 1 },
    };
    super(fragmentShader, uniforms);
    this.lookup = lookup;
    this.uniforms = uniforms;
  }

  update(bloomStrength: number, exposure: number): void {
    this.uniforms.uBloomStrength.value = bloomStrength;
    this.uniforms.uExposure.value = exposure;
  }

  override dispose(): void {
    super.dispose();
    this.lookup.dispose();
  }
}
