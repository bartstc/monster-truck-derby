uniform vec3 uLineColor;
uniform vec3 uRingColor;
uniform vec3 uGlowColor;
uniform vec3 uOuterColor;
uniform vec3 uBeamColor;
uniform float uLineStrength;
uniform float uGlowStrength;
uniform float uBeamStrength;
uniform float uTurnRad;
uniform float uPulse;
// The place of the ring that moves out during the boost, 0..1. 1 is invisible.
uniform float uWave;
uniform float uRadius;
uniform float uHalfLength;
uniform float uArenaHalfSize;
uniform vec2 uGridCell;
varying vec2 vLocal;
varying vec2 vGround;

const float PI = 3.14159265;
const float GLOW_WIDTH = 1.5;

// Flat levels, with a dither between them.
float steps(float share, float levels) {
  return floor(share * levels + bayer4(gl_FragCoord.xy + uGridCell)) / levels;
}

// A line at `distance` = 0 that is one art pixel wide.
float line(float distance) {
  float pixel = length(vec2(dFdx(distance), dFdy(distance)));
  return 1.0 - step(0.6 * pixel, abs(distance));
}

float hexagon(vec2 p) {
  p = abs(p);
  return max(p.y, dot(p, vec2(0.8660254, 0.5)));
}

// Four signs of 3 x 5 cells between the two rings. The bits of `sign` are the cells.
float runes(vec2 p) {
  const float CELL = 0.14;
  int sign;
  vec2 q;
  if (abs(p.x) > abs(p.y)) {
    sign = p.x > 0.0 ? 23213 : 11962;
    q = vec2(-p.y, abs(p.x));
  } else {
    sign = p.y > 0.0 ? 31533 : 19437;
    q = vec2(p.x, abs(p.y));
  }
  ivec2 cell = ivec2(floor(vec2(q.x / CELL + 1.5, (q.y - uRadius + 0.4) / CELL + 2.5)));
  if (cell.x < 0 || cell.x > 2 || cell.y < 0 || cell.y > 4) return 0.0;
  return float((sign >> (cell.y * 3 + cell.x)) & 1);
}

// Two cones that start at the nose and become wider and weaker.
float beam() {
  float reach = vLocal.y - uHalfLength;
  float center = 0.45 + 0.14 * reach;
  float width = 0.55 + 0.26 * max(reach, 0.0);
  float side = (abs(vLocal.x) - center) / width;
  float along = smoothstep(-0.3, 0.8, reach) * (1.0 - smoothstep(1.2, 6.0, reach));
  return exp(-side * side) * along;
}

void main() {
  // The light stops at the walls.
  if (max(abs(vGround.x), abs(vGround.y)) > uArenaHalfSize) discard;

  float c = cos(uTurnRad);
  float s = sin(uTurnRad);
  vec2 p = mat2(c, s, -s, c) * vLocal;
  float radius = length(p);
  float inner = uRadius - 0.8;

  float sector = PI / 6.0;
  float angle = atan(p.y, p.x);
  float offset = angle - sector * floor(angle / sector + 0.5);
  float tick = step(abs(sin(offset) * radius), 0.06)
    * step(uRadius, radius) * step(radius, uRadius + 0.35);

  float magenta = max(line(radius - uRadius), max(tick, runes(p)));
  magenta = max(magenta, line(hexagon(p) - inner * 0.8660254));
  float wave = line(radius - uRadius - uWave * GLOW_WIDTH) * (1.0 - uWave);
  float cyan = line(radius - inner);

  float outside = max(radius - uRadius, 0.0) / GLOW_WIDTH;
  float inside = smoothstep(inner - 1.2, uRadius, radius);
  float glow = steps((1.0 - smoothstep(0.0, 1.0, outside)) * mix(0.35, 1.0, inside), 3.0);
  vec3 glowColor = mix(uGlowColor, uOuterColor, smoothstep(0.1, 0.7, outside));

  vec3 light = (uLineColor * (magenta + wave) + uRingColor * cyan) * uLineStrength;
  light += glowColor * glow * uGlowStrength;
  light *= 1.0 + uPulse;
  light += uBeamColor * steps(beam(), 5.0) * uBeamStrength;
  gl_FragColor = vec4(light, 1.0);
  #include <colorspace_fragment>
}
