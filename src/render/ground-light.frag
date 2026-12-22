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
uniform int uSymbol;
uniform float uLoad;
// The place of the ring that moves out during the boost, 0..1. 1 is invisible.
uniform float uWave;
uniform float uRadius;
uniform float uHalfLength;
uniform vec2 uArenaHalf;
uniform vec2 uGridCell;
varying vec2 vLocal;
varying vec2 vGround;

const float PI = 3.14159265;
const float GLOW_WIDTH = 1.5;
const float IDLE_RING = 0.45;
const float IDLE_GLOW = 0.3;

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

// A bolt of 5 x 6 cells in the middle of the Thunder ring. The bits are the cells, from the lower left.
float bolt(vec2 p) {
  const int BOLT = 818887875;
  float cell = uRadius * 0.16;
  ivec2 c = ivec2(floor(p / cell + vec2(2.5, 3.0)));
  if (c.x < 0 || c.x > 4 || c.y < 0 || c.y > 5) return 0.0;
  return float((BOLT >> (c.y * 5 + c.x)) & 1);
}

// A bat of 7 x 4 cells in the middle of the Dracula pool: wing tips, ears, body and a scalloped lower edge.
float bat(vec2 p) {
  const int BAT = 138280874;
  float cell = uRadius * 0.16;
  ivec2 c = ivec2(floor(p / cell + vec2(3.5, 2.0)));
  if (c.x < 0 || c.x > 6 || c.y < 0 || c.y > 3) return 0.0;
  return float((BAT >> (c.y * 7 + c.x)) & 1);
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
  if (any(greaterThan(abs(vGround), uArenaHalf))) discard;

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

  float magenta;
  if (uSymbol == 1) {
    // The bolt does not turn, so that it always points to the front.
    magenta = max(line(hexagon(p) - uRadius * 0.8660254), bolt(vLocal) * 0.6);
    magenta = max(magenta, line(hexagon(p) - (uRadius - 0.3) * 0.8660254));
  } else if (uSymbol == 2) {
    // A crystal hexagon with spikes on its corners, and a snowflake of six arms with two barbs each.
    float hex = hexagon(p);
    magenta = line(hex - uRadius * 0.8660254);
    // Six arms, on the corners of the hexagon.
    float sixth = angle - (PI / 3.0) * floor(angle / (PI / 3.0) + 0.5);
    vec2 arm = vec2(cos(sixth), sin(sixth)) * radius;
    float spike = step(abs(arm.y), 0.05) * step(uRadius * 0.85, radius) * step(radius, uRadius + 0.3);
    float flake = step(abs(arm.y), 0.06) * step(radius, inner * 0.75);
    vec2 barb = vec2(arm.x - inner * 0.45, abs(arm.y));
    flake = max(flake, step(abs(barb.x - barb.y), 0.07) * step(barb.y, inner * 0.18));
    magenta = max(magenta, max(spike, flake));
  } else if (uSymbol == 3) {
    // A dim pool with an edge, stepped rings that move slowly out, and a bat that always points to the front.
    float pool = step(radius, uRadius);
    float ripple = fract(radius / (uRadius * 0.34) - uTurnRad * 0.5);
    magenta = max(line(radius - uRadius), pool * 0.22);
    magenta = max(magenta, step(0.88, ripple) * pool * 0.55);
    magenta = max(magenta, bat(vLocal) * 0.7);
  } else if (uSymbol == 4) {
    // A hex ring, and a trefoil inside: three circles on thirds of the circle around a small center ring.
    magenta = line(hexagon(p) - uRadius * 0.8660254);
    magenta = max(magenta, line(hexagon(p) - (uRadius - 0.25) * 0.8660254));
    float third = angle - (2.0 * PI / 3.0) * floor(angle / (2.0 * PI / 3.0) + 0.5);
    vec2 lobe = vec2(cos(third), sin(third)) * radius - vec2(inner * 0.42, 0.0);
    magenta = max(magenta, line(length(lobe) - inner * 0.3));
    magenta = max(magenta, line(radius - inner * 0.12));
  } else if (uSymbol == 5) {
    // A ring with eight gaps. In each gap a crack goes in to the center and becomes narrow, with one bend.
    float eighth = angle - (PI / 4.0) * floor(angle / (PI / 4.0) + 0.5);
    vec2 crack = vec2(cos(eighth), sin(eighth)) * radius;
    float share = clamp((crack.x - inner * 0.35) / (uRadius - inner * 0.35), 0.0, 1.0);
    float bend = 0.16 * (1.0 - abs(share * 2.0 - 1.0));
    float inCrack = step(abs(crack.y - bend), 0.15 * share) * step(0.01, share) * step(radius, uRadius);
    magenta = max(line(radius - uRadius) * step(0.3, abs(crack.y)), inCrack * 0.8);
  } else {
    magenta = max(line(radius - uRadius), max(tick, runes(p)));
    magenta = max(magenta, line(hexagon(p) - inner * 0.8660254));
  }
  float wave = line(radius - uRadius - uWave * GLOW_WIDTH) * (1.0 - uWave);
  float cyan = line(radius - inner);
  // Mammoth: the full circle shows only during the power.
  bool dim = uSymbol == 6 && uLoad == 0.0;
  if (dim) {
    magenta = line(radius - uRadius) * IDLE_RING;
    cyan = 0.0;
  }

  float outside = max(radius - uRadius, 0.0) / GLOW_WIDTH;
  float inside = smoothstep(inner - 1.2, uRadius, radius);
  float glow = steps((1.0 - smoothstep(0.0, 1.0, outside)) * mix(0.35, 1.0, inside), 3.0);
  if (dim) glow *= IDLE_GLOW;
  vec3 glowColor = mix(uGlowColor, uOuterColor, smoothstep(0.1, 0.7, outside));

  vec3 light = (uLineColor * (magenta + wave) + uRingColor * cyan) * uLineStrength;
  light += glowColor * glow * uGlowStrength;
  light *= 1.0 + uPulse + uLoad;
  light += uBeamColor * steps(beam(), 5.0) * uBeamStrength;
  gl_FragColor = vec4(light, 0.0);
  #include <colorspace_fragment>
}
