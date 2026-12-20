uniform sampler2D uScene;
uniform sampler2D uSurface;
uniform vec3 uColor;
uniform mat4 uCameraWorld;
// The center of the picture is 0.
uniform vec2 uPictureSize;
uniform float uTexel;
uniform vec3 uFocus;
uniform vec2 uGridCell;
uniform vec2 uDrift;
uniform float uStrength;
uniform float uTop;
uniform float uClearRadius;
uniform float uFullRadius;
uniform float uPatchSize;
uniform float uPatchShare;

const float LEVELS = 6.0;

void main() {
  ivec2 pixel = ivec2(gl_FragCoord.xy);
  gl_FragColor = texelFetch(uScene, pixel, 0);
  float distance = texelFetch(uSurface, pixel, 0).w;
  if (distance == 0.0) return;

  vec2 view = (gl_FragCoord.xy - uPictureSize * 0.5) * uTexel;
  vec3 world = (uCameraWorld * vec4(view, -distance, 1.0)).xyz;

  float low = 1.0 - smoothstep(0.0, max(uTop, 0.01), world.y);
  float away = smoothstep(uClearRadius, uFullRadius, length(world.xz - uFocus.xz));
  float banks = mix(1.0, blobs((world.xz + uDrift) / max(uPatchSize, 0.1)) * 1.6, uPatchShare);
  float fog = clamp(uStrength * low * away * banks, 0.0, 1.0);

  fog = floor(fog * LEVELS + bayer4(gl_FragCoord.xy + uGridCell)) / LEVELS;
  gl_FragColor = mix(gl_FragColor, vec4(uColor, 0.0), fog);
}
