uniform vec3 uColor;
uniform float uStrength;
varying float vLight;

void main() {
  // The alpha stays 0, because the rain has no bloom.
  gl_FragColor = vec4(uColor * uStrength * vLight, 0.0);
}
