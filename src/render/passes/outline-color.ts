import { type Color, type ShaderMaterial } from "three";

const ORIGINAL = "gl_FragColor = texel * Strength;";

/** Mixes a palette color into the silhouettes of `RenderPixelatedPass`. Returns the uniform for the share of the color. */
export const addOutlineColor = (
  material: ShaderMaterial,
  color: Color
): { value: number } => {
  if (!material.fragmentShader.includes(ORIGINAL)) {
    throw new Error("The shader of RenderPixelatedPass changed.");
  }
  const tint = { value: 0 };
  material.uniforms.uOutlineColor = { value: color };
  material.uniforms.uOutlineTint = tint;
  material.fragmentShader =
    `uniform vec3 uOutlineColor;\nuniform float uOutlineTint;\n${material.fragmentShader}`.replace(
      ORIGINAL,
      `${ORIGINAL}\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uOutlineColor, uOutlineTint * dei);`
    );
  return tint;
};
