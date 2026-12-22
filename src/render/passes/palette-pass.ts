import { Data3DTexture, type Texture } from "three";

import { createPaletteLookup, LOOKUP_SIZE } from "../palette-lookup";

import { FullScreenPass } from "./full-screen-pass";
import fragmentShader from "./palette.frag?raw";

const createLookupTexture = (colors: readonly string[]): Data3DTexture => {
  const texture = new Data3DTexture(
    createPaletteLookup(colors),
    LOOKUP_SIZE,
    LOOKUP_SIZE,
    LOOKUP_SIZE
  );
  texture.needsUpdate = true;
  return texture;
};

// AIDEV-NOTE: No pass after this one can make a new color. Its target has 8 bits and sRGB values, so that the colors
// stay exact up to the canvas.
/** Adds the bloom, and changes each pixel to the nearest color of the palette. */
export class PalettePass extends FullScreenPass {
  private readonly lookups: readonly Data3DTexture[];
  private readonly uniforms;

  /** Trucks can only have the `main` colors. The ground, the arena and the props also have the `environment` colors. */
  constructor(
    scene: Texture,
    bloom: Texture,
    surface: Texture,
    main: readonly string[],
    environment: readonly string[]
  ) {
    const lookup = createLookupTexture(main);
    const arenaLookup = createLookupTexture([...environment, ...main]);
    const uniforms = {
      uScene: { value: scene },
      uBloom: { value: bloom },
      uSurface: { value: surface },
      uLookup: { value: lookup },
      uArenaLookup: { value: arenaLookup },
      uBloomStrength: { value: 0 },
      uExposure: { value: 1 },
    };
    super(fragmentShader, uniforms);
    this.lookups = [lookup, arenaLookup];
    this.uniforms = uniforms;
  }

  update(bloomStrength: number, exposure: number): void {
    this.uniforms.uBloomStrength.value = bloomStrength;
    this.uniforms.uExposure.value = exposure;
  }

  override dispose(): void {
    super.dispose();
    for (const lookup of this.lookups) lookup.dispose();
  }
}
