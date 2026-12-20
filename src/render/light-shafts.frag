uniform vec3 uColor;
uniform float uStrength;
uniform vec2 uGridCell;
// x is the position between the sides, from -1 to 1. y is 0 at the floor and 1 at the lamp.
varying vec2 vShaft;

const float LEVELS = 5.0;

void main() {
  float side = 1.0 - smoothstep(0.45, 1.0, abs(vShaft.x));
  float light = side * smoothstep(0.05, 0.4, vShaft.y) * mix(0.3, 1.0, vShaft.y * vShaft.y);
  light = floor(light * LEVELS + bayer4(gl_FragCoord.xy + uGridCell)) / LEVELS;
  // The alpha stays 0, because the shaft has no bloom.
  gl_FragColor = vec4(uColor * light * uStrength, 0.0);
}
