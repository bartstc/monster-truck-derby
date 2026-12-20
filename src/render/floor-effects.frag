uniform sampler2D uReflection;
uniform vec2 uGridCell;
uniform float uReflectionStrength;
uniform float uPuddleDarkness;
uniform float uPuddleSize;
uniform float uPuddleShare;
uniform float uSpread;

vec3 floorEffects(vec3 color) {
  // 0 on the dry floor, 0.5 on the edge of a puddle, 1 in the puddle.
  float level = blobs(vWorld.xz / max(uPuddleSize, 0.1));
  float wet = 0.5 * (step(1.0 - uPuddleShare, level) + step(1.06 - uPuddleShare, level));
  color *= 1.0 - uPuddleDarkness * wet;

  // Each pair of pixel rows moves to the side by whole pixels, and some short dashes are missing.
  vec2 pixel = floor(gl_FragCoord.xy) + uGridCell;
  float row = floor(pixel.y / 2.0);
  float shift = floor((hash(vec2(row, 7.0)) * 2.0 - 1.0) * uSpread + 0.5);
  float dash = step(0.25, hash(vec2(floor((pixel.x + shift) / 5.0), row)));
  ivec2 size = textureSize(uReflection, 0);
  ivec2 source = clamp(ivec2(gl_FragCoord.xy) + ivec2(int(shift), 0), ivec2(0), size - 1);
  color += texelFetch(uReflection, source, 0).rgb * uReflectionStrength * wet * dash;
  return color;
}
