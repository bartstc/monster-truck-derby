// x and y of the normal in view space, the surface ID, and the distance from the plane of the camera in meters.
layout(location = 1) out highp vec4 gSurface;
uniform float uSurfaceId;
uniform float uEmissive;
uniform vec3 uNeonColors[NEON_COLORS];
uniform float uNeonBrightness;
uniform float uCloudDarkness;
uniform float uCloudSize;
uniform float uCloudShare;
uniform vec2 uCloudOffset;
varying vec3 vWorld;
uniform vec3 uPaleColor;
// x is the brightness, and y is the paleness.
uniform vec2 uGroundTone;
uniform vec2 uObstacleTone;

// A surface with a neon color of the palette emits light.
float emission(vec3 color) {
  float neon = uEmissive;
  for (int i = 0; i < NEON_COLORS; i++) {
    neon = max(neon, 1.0 - step(0.02, distance(color, uNeonColors[i])));
  }
  return neon;
}

// The tone of the weather. Trucks and neon keep their color. The brightest channel stays equal with each paleness.
vec3 weatherColor(vec3 color) {
  if (uSurfaceId == 3.0 || emission(color) > 0.0) return color;
  vec2 tone = uSurfaceId == 0.0 ? uGroundTone : uObstacleTone;
  float level = max(color.r, max(color.g, color.b));
  vec3 pale = uPaleColor / max(uPaleColor.r, max(uPaleColor.g, uPaleColor.b)) * level;
  return mix(color, pale, tone.y) * tone.x;
}

float cloudLight(vec2 ground) {
  float cloud = blobs((ground + uCloudOffset) / max(uCloudSize, 0.1));
  float shade = 0.5 * (step(1.0 - uCloudShare, cloud) + step(1.05 - uCloudShare, cloud));
  return 1.0 - uCloudDarkness * shade;
}
