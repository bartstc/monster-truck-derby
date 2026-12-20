uniform sampler2D uReflection;
uniform vec2 uGridCell;
uniform float uReflectionStrength;
uniform float uPuddleDarkness;
uniform float uPuddleSize;
uniform float uPuddleShare;
uniform float uSpread;
uniform float uCloudDarkness;
uniform float uCloudSize;
uniform float uCloudShare;
uniform vec2 uCloudOffset;
varying vec2 vGround;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float valueNoise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + 1.0), f.x),
    f.y
  );
}

float blobs(vec2 p) {
  return valueNoise(p) * 0.7 + valueNoise(p * 2.3 + 17.0) * 0.3;
}

vec3 floorEffects(vec3 color) {
  // 0 on the dry floor, 0.5 on the edge of a puddle, 1 in the puddle.
  float level = blobs(vGround / max(uPuddleSize, 0.1));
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

  float cloud = blobs((vGround + uCloudOffset) / max(uCloudSize, 0.1));
  float shade = 0.5 * (step(1.0 - uCloudShare, cloud) + step(1.05 - uCloudShare, cloud));
  return color * (1.0 - uCloudDarkness * shade);
}
