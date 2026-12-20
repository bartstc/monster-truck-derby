uniform sampler2D uScene;
uniform sampler2D uSurface;
uniform vec3 uTruckColor;
uniform vec3 uArenaColor;
// The direction to the sun in view space.
uniform vec3 uSun;
// The size of an art pixel in meters.
uniform float uTexel;
uniform float uSilhouetteStrength;
uniform float uHighlightStrength;

const float GROUND = 0.0;
const float TRUCK = 3.0;
// The smallest steps in the distance that make a line, in meters.
const float STEP_SAME = 0.25;
const float STEP_TRUCK = 0.05;
// The smallest difference between two normals that makes a highlight.
const float CREASE = 0.12;

vec3 normalOf(vec4 surface) {
  return vec3(surface.xy, sqrt(max(0.0, 1.0 - dot(surface.xy, surface.xy))));
}

// The change of the distance on a flat surface, from one pixel to the next.
float slope(vec3 normal, vec2 direction) {
  return dot(normal.xy, direction) * uTexel / max(normal.z, 0.1);
}

void main() {
  ivec2 pixel = ivec2(gl_FragCoord.xy);
  ivec2 last = textureSize(uScene, 0) - 1;
  gl_FragColor = texelFetch(uScene, pixel, 0);
  vec4 surface = texelFetch(uSurface, pixel, 0);
  // The ground has no lines, and the line of an object is on the object.
  if (surface.w == 0.0 || surface.z == GROUND) return;

  vec3 normal = normalOf(surface);
  float sun = dot(normal, uSun);
  float line = 0.0;
  float highlight = 0.0;
  for (int i = 0; i < 4; i++) {
    ivec2 direction = i == 0 ? ivec2(1, 0) : i == 1 ? ivec2(-1, 0) : i == 2 ? ivec2(0, 1) : ivec2(0, -1);
    vec4 other = texelFetch(uSurface, clamp(pixel + direction, ivec2(0), last), 0);
    if (other.w == 0.0) continue;
    vec3 otherNormal = normalOf(other);
    vec2 d = vec2(direction);

    bool truckEdge = surface.z == TRUCK && other.z != TRUCK;
    float gap = other.w - surface.w - max(0.0, max(slope(normal, d), slope(otherNormal, d)));
    line = max(line, step(truckEdge ? STEP_TRUCK : STEP_SAME, gap));

    bool convex = dot(otherNormal.xy - normal.xy, d) > 0.0;
    bool crease = 1.0 - dot(normal, otherNormal) > CREASE;
    if (convex && crease && other.z == surface.z && sun > 0.0 && sun > dot(otherNormal, uSun)) highlight = 1.0;
  }

  // Neon stays bright on an edge.
  if (gl_FragColor.a > 0.5) return;
  vec3 lineColor = surface.z == TRUCK ? uTruckColor : uArenaColor;
  gl_FragColor.rgb *= 1.0 + uHighlightStrength * highlight * (1.0 - line);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, lineColor, uSilhouetteStrength * line);
}
