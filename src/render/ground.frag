uniform vec3 uTones[TONES];
// x and z of the center, and the radius.
uniform vec4 uObstacles[OBSTACLES];
// Half of the size along X and Z, the radius of the valley and the start of the bank. The last two are 0 without them.
uniform vec4 uArena;
uniform float uBankHeight;
// The size and the share of the zones, and the size and the share of the clods.
uniform vec4 uZone;
// The share of the grains and of the wear.
uniform vec4 uDetail;
uniform float uToneShift;
uniform sampler2D uReflection;
uniform vec2 uGridCell;
uniform float uReflectionStrength;
// The size, the share, the spread and the darkness.
uniform vec4 uPuddle;

// The result of a look: the ramp, the tone in it, how easily a puddle is here, and 0 if the rain does not darken it.
ivec2 gRamp;
int gTone;
float gLow;
int gSoaks;
// The shift for the light, or 1 to use the real light.
int gLight;

void set(ivec2 ramp, int tone) {
  gRamp = ramp;
  gTone = tone;
}

// The place on a grid of art pixels that is fixed in the world. The camera snaps to this grid.
vec2 grainCell() {
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  return floor(vec2(dot(vWorld, right), dot(vWorld, up)) / GRAIN);
}

// 1 on a line of one art pixel, or of `width` meters if this is wider.
float thin(float value, float width) {
  return step(abs(value), max(width * 0.5, 0.5 * fwidth(value)));
}

// The distance to the nearest multiple of `size`.
float nearest(float value, float size) {
  return value - size * floor(value / size + 0.5);
}

// 1 on the lines at the multiples of `size`.
// AIDEV-NOTE: The derivative is from `value`. nearest() jumps between two lines, and its derivative gives false lines.
float lines(float value, float size, float width) {
  return step(abs(nearest(value, size)), max(width * 0.5, 0.5 * fwidth(value)));
}

vec2 toSun() {
  return normalize((vec4(directionalLights[0].direction, 0.0) * viewMatrix).xz);
}

// -1, 0 or 1. Long grains lie along the rows of the picture.
int grain(vec2 cell, float share) {
  float a = hash(floor(cell / vec2(2.0, 1.0)) + 31.0);
  float b = hash(cell + 71.0);
  if (a < share * 0.35 || b < share * 0.15) return -1;
  if (a > 1.0 - share * 0.35 || b > 1.0 - share * 0.15) return 1;
  return 0;
}

float obstacleDistance(vec2 p) {
  float least = 1000.0;
  for (int i = 0; i < OBSTACLES; i++) {
    least = min(least, distance(p, uObstacles[i].xy) - uObstacles[i].z);
  }
  return least;
}

#if GROUND_LOOK == 0

// Two ruts of a truck along a circle. x is 1 in a rut, and y is 1 on its lip on the sunny side.
vec2 ruts(vec2 p, vec2 center, float radius, float seed) {
  vec2 q = p - center;
  float away = length(q);
  float bend = (valueNoise(p / 9.0 + seed) - 0.5) * 3.0;
  float d = away - radius + bend;
  float e = abs(d) - 1.15;
  float width = 0.36 + 0.16 * valueNoise(p / 3.0 + seed);
  // The ruts have gaps.
  if (valueNoise(p / 13.0 + seed * 3.0) > uDetail.y) return vec2(0.0);
  float ragged = (hash(grainCell()) - 0.5) * 0.12;
  if (abs(e + ragged) < width) return vec2(1.0, 0.0);
  float side = dot(q / max(away, 0.01), toSun()) * sign(d) * sign(e);
  return vec2(0.0, step(abs(e), width + 0.16) * step(side, -0.2));
}

void bank(vec2 p, float radius) {
  float around = atan(p.y, p.x);
  float up = vWorld.y;
  float slope = radius - uArena.w;
  set(BANK, 2);
  gLow = -1.0;
  gSoaks = 1;
  float stain = blobs(vec2(around * 24.0, slope * 0.35));
  if (stain > 0.76) gTone = 1;
  if (lines(around, 0.0981748, 0.07 / radius) > 0.0 || thin(slope - 7.0, 0.07) > 0.0) gTone = 1;
  // The dirt of the floor lies on the lower part.
  float drift = 1.4 + blobs(p / 3.5) * 4.0 + (hash(grainCell()) - 0.5) * 0.9;
  if (slope < drift) set(GROUND, slope < drift - 1.2 ? 3 : 4);
  if (radius < uArena.x - 0.1) return;
  // The wall: a dark foot, the orange band and the light cap.
  float wall = up - uBankHeight;
  // The shadow map is too coarse for the low wall, so only its direction gives the light.
  gLight = dot(p, toSun()) < 0.0 ? 0 : -1;
  set(BANK, 1);
  if (wall > 0.25 && wall < 0.85) {
    set(STRIPE, hash(floor(grainCell() / 2.0)) < 0.08 ? 1 : 2);
    gSoaks = 0;
  }
  if (wall > 1.0) set(BANK, 3);
}

void look() {
  vec2 p = vWorld.xz;
  float radius = length(p);
  if (radius > uArena.w) {
    bank(p, radius);
    return;
  }
  vec2 cell = grainCell();
  vec2 warp = vec2(valueNoise(p / 5.0), valueNoise(p / 5.0 + 40.0)) * 0.7;
  bool loose = blobs(p / uZone.x + warp) > 1.0 - uZone.y;
  int tone = loose ? 4 : 3;

  // Two lanes that a machine made smooth.
  float lane = min(abs(radius - 45.0 + warp.x * 2.0), abs(radius - 60.0 - warp.y * 2.0));
  bool groomed = lane < 2.6;
  float clod = blobs(p / uZone.z + 9.0) - 0.5;
  float limit = 0.5 - uZone.w * (groomed ? 0.45 : 1.0);
  if (clod > limit * 0.62) tone += 1;
  if (clod < -limit * 0.62) tone -= 1;
  tone += grain(cell, uDetail.x * (loose ? 1.5 : 1.0) * (groomed ? 0.5 : 1.0));
  tone = clamp(tone, 2, 5);
  // The light crests are rare.
  if (tone == 5 && hash(floor(cell / 3.0)) > 0.35) tone = 4;

  if (radius < uArena.z) {
    float share = radius / uArena.z;
    // The slope on the sunny side looks away from the sun.
    float away = dot(p / max(radius, 0.01), toSun());
    float steep = 1.0 - abs(share - 0.55) * 2.6 + (warp.x - 0.35) * 0.8;
    if (away > 0.3 && steep > 0.25) tone -= 1;
    if (away < -0.45 && steep > 0.4 && clod > 0.0) tone += 1;
    float ring = share * uArena.z + (blobs(p / 3.0) - 0.5) * 3.5;
    gLow = 0.22 * (1.0 - smoothstep(6.0, 13.0, ring));
    if (ring > 7.2 && ring < 11.0) tone -= 1;
    // What is left of a painted logo.
    float worn = hash(cell + 5.0) + blobs(p / 1.6);
    float bar = min(abs(p.x - p.y), abs(p.x + p.y)) * 0.7071;
    bool logo = abs(radius - 5.4) < 0.28 || abs(radius - 4.6) < 0.1 || (radius < 3.6 && bar < 0.32);
    if (logo && worn < 0.95) {
      set(BANK, worn < 0.5 ? 3 : 2);
      gSoaks = 1;
      return;
    }
  } else {
    // Mounds: one in some of the cells of a coarse grid. They are flat, only the tones show a shape.
    vec2 home = floor(p / 17.0);
    if (hash(home + 3.0) < 0.55) {
      vec2 middle = (home + 0.3 + 0.4 * vec2(hash(home + 11.0), hash(home + 23.0))) * 17.0;
      float size = 1.0 + hash(home + 37.0);
      float turn = hash(home + 53.0) * 3.0;
      vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * (p - middle) / size / vec2(1.5, 0.9);
      float edge = length(q) + (valueNoise(p * 1.6) - 0.5) * 0.7;
      float lit = dot((p - middle) / size, toSun()) + (valueNoise(p * 3.0) - 0.5) * 0.4;
      float middleRadius = length(middle);
      if (middleRadius > uArena.z + 3.0 && middleRadius < uArena.w - 3.0) {
        if (edge < 1.0) {
          set(GROUND, lit > 0.3 ? 5 : lit > -0.25 ? 4 : 2);
          gLow = -0.5;
          return;
        }
        if (edge < 1.35 && lit < -0.3) tone = 1;
      }
    }
  }
  tone = clamp(tone, 1, 5);

  vec2 rut = max(ruts(p, vec2(0.0), 35.0, 3.0), ruts(p, vec2(5.0, -4.0), 48.0, 11.0));
  rut = max(rut, ruts(p, vec2(-4.0, 6.0), 54.0, 23.0));
  rut = max(rut, ruts(p, vec2(20.0, 17.0), 29.0, 37.0));
  rut = max(rut, ruts(p, vec2(-23.0, -12.0), 32.0, 51.0));
  if (rut.x > 0.0) {
    tone = hash(floor(cell / vec2(3.0, 1.0))) < 0.12 ? 2 : 1;
    gLow += 0.2;
  } else if (rut.y > 0.0) {
    tone = max(tone, 4) + (hash(cell) < 0.3 ? 1 : 0);
  }
  set(GROUND, min(tone, 5));
}

#elif GROUND_LOOK == 1

const float BAY = 2.7;
// The painted area. Behind it are the islands, the cross lanes and the sidewalk.
const float BAYS_END = 54.0;
const float ISLAND_END = 58.2;

// A letter of 4 x 5 cells. The bits are the cells, from the upper left.
float letter(vec2 q, int bits) {
  ivec2 c = ivec2(floor(q / 0.42));
  if (c.x < 0 || c.x > 3 || c.y < 0 || c.y > 4) return 0.0;
  return float((bits >> (c.y * 4 + c.x)) & 1);
}

float arrow(vec2 q) {
  float head = step(0.0, q.x) * step(abs(q.y), 0.85 - q.x * 0.6) * step(q.x, 1.4);
  float shaft = step(-2.0, q.x) * step(q.x, 0.0) * step(abs(q.y), 0.2);
  return max(head, shaft);
}

void look() {
  vec2 p = vWorld.xz;
  vec2 cell = grainCell();
  float ax = abs(p.x);
  float az = abs(p.y);
  vec2 warp = vec2(valueNoise(p / 4.0), valueNoise(p / 4.0 + 40.0)) * 0.6;
  // The lanes are at 0, 16.5 and 33, and the double rows of bays are between them. A single row is at each long wall.
  float lane = abs(nearest(p.y, 16.5));
  float row = p.y - (floor(p.y / 16.5) + 0.5) * 16.5;
  bool inRows = az < 41.25;

  int tone = 4;
  float zone = blobs(p / uZone.x + warp);
  if (zone > 1.0 - uZone.y) tone = 5;
  else if (zone < 0.24) tone = 3;
  // The tires make two light bands in each lane.
  float cross = abs(ax - 62.4);
  float band = min(abs(lane - 1.5), cross < 3.6 ? abs(cross - 1.6) : 100.0);
  if (band < 0.85 && valueNoise(p / vec2(5.0, 1.6)) + (hash(cell) - 0.5) * 0.25 > 0.36) tone = 5;

  // Fresh patches with an edge of sealant.
  vec2 home = floor(p / uZone.z);
  if (hash(home + 5.0) < uZone.w) {
    vec2 size = vec2(1.5) + 1.5 * vec2(hash(home + 13.0), hash(home + 29.0));
    vec2 room = vec2(uZone.z) - size * 2.0;
    vec2 q = abs(p - home * uZone.z - size - room * vec2(hash(home + 41.0), hash(home + 57.0))) - size;
    float edge = max(q.x, q.y);
    if (edge < 0.0) tone = 3;
    if (thin(edge, 0.1) > 0.0) tone = 2;
  }
  tone += grain(cell, uDetail.x);

  // Cracks are the level lines of a noise. Some have a wide band of sealant.
  float bend = valueNoise(p / 7.0 + 3.0) * 0.75 + valueNoise(p / 1.7) * 0.25 - 0.5;
  float cracked = valueNoise(p / 11.0 + 70.0);
  if (cracked < uDetail.y && thin(bend, 0.0) > 0.0) tone = 1;
  if (cracked > 1.0 - uDetail.y * 0.6 && abs(bend) < 1.2 * fwidth(bend)) tone = 2;
  set(GROUND, clamp(tone, 1, 6));

  bool bays = inRows && ax < BAYS_END && abs(row) < 5.0;
  if (bays) {
    // Oil under the engine of a parked car.
    vec2 bay = vec2(floor(p.x / BAY), floor(p.y / 8.25));
    vec2 q = p - vec2((bay.x + 0.5) * BAY, (bay.y + 0.5) * 8.25 + (hash(bay) - 0.5) * 1.5);
    float spot = length(q) + (valueNoise(p * 3.0) - 0.5) * 0.7;
    float size = 0.35 + 0.45 * hash(bay + 9.0);
    if (hash(bay + 19.0) < 0.45 && spot < size) set(GROUND, spot < size * 0.5 ? 0 : 1);
    gLow = 0.07;
  }

  // The paint. Some pixels are missing, and more of them where the tires go.
  float worn = 0.5 * valueNoise(p * 6.0) + 0.4 * hash(cell.yx * 3.0 + 3.0) + 0.6 * blobs(p / 2.4);
  bool paint = false;
  if (inRows && ax < BAYS_END + 0.1) {
    paint = abs(row) < 5.0 && min(abs(nearest(p.x, BAY)), abs(row)) < 0.08;
  }
  float along = nearest(p.x - 12.0, 24.0);
  float way = p.y > 8.0 ? -1.0 : 1.0;
  if (ax < BAYS_END && lane < 2.0) paint = paint || arrow(vec2(along * way, nearest(p.y, 16.5))) > 0.0;
  if (az < 30.0 && ax > ISLAND_END) {
    int id = int(floor(p.y / 16.5)) + 2;
    int bits = id == 0 ? 630678 : id == 1 ? 497559 : id == 2 ? 921886 : 498071;
    vec2 q = vec2(p.x - sign(p.x) * 62.4 + 0.84, row + 1.05);
    paint = paint || letter(q, bits) > 0.0;
  }
  if (paint && worn < 1.05) {
    set(PAINT, worn > 0.82 ? 1 : 2);
    gSoaks = 0;
  }

  // The islands at the ends of the rows, and the sidewalk along the wall: a yellow curb around grass or concrete.
  vec2 half_ = vec2((ISLAND_END - BAYS_END) * 0.5 - 0.3, 4.6);
  vec2 q = abs(vec2(ax - (BAYS_END + ISLAND_END) * 0.5, row)) - half_ + 1.4;
  float island = inRows ? length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 1.4 : 100.0;
  float walk = min(uArena.x - 3.2 - ax, uArena.y - 3.2 - az);
  if (island < 0.0) {
    bool light = blobs(p / 1.3) + float(grain(cell, 0.3)) * 0.12 > 0.52;
    set(GRASS, light ? 2 : 1);
    gLow = -1.0;
  } else if (walk < 0.0) {
    set(GROUND, blobs(p / 2.6) > 0.62 ? 7 : 6);
    float slab = max(lines(p.x, 2.0, 0.0), lines(p.y, 2.0, 0.0));
    if (slab > 0.0) gTone = 5;
    if (hash(cell + 13.0) < 0.05) gTone -= 1;
    gLow = -0.3;
  }
  float curb = min(island < 0.0 ? -island : 100.0, walk < 0.0 ? -walk : 100.0);
  if (curb < 0.32) {
    // The side of the curb that the camera sees is darker.
    bool front = curb < 0.12;
    set(CURB, front ? 1 : 2);
    if (hash(floor(cell / 2.0)) < 0.12) gTone -= 1;
    gSoaks = 0;
  } else if (island > 0.0 && island < 0.7 || walk > 0.0 && walk < 0.9) {
    // Dirt and water collect at the curb.
    if (hash(cell + 2.0) < 0.5) gTone = max(gTone - 1, 0);
    gLow = 0.12;
  }
}

#else

void look() {
  vec2 p = vWorld.xz;
  vec2 cell = grainCell();
  vec2 warp = vec2(valueNoise(p / 5.0), valueNoise(p / 5.0 + 40.0)) * 0.8;
  float zone = blobs(p / uZone.x + warp);
  int tone = zone > 1.0 - uZone.y ? 4 : zone < uZone.y * 0.8 ? 2 : 3;
  float clod = blobs(p / uZone.z + 9.0) - 0.5;
  if (clod > (0.5 - uZone.w) * 0.62) tone += 1;
  if (clod < -(0.5 - uZone.w) * 0.62) tone -= 1;
  tone += grain(cell, uDetail.x);
  set(GROUND, clamp(tone, 1, 5));

  // Greasy dirt lies along the walls and the obstacles, and on some places of the open floor.
  float wall = min(uArena.x - abs(p.x), uArena.y - abs(p.y));
  float pile = min(wall, obstacleDistance(p));
  float ragged = (hash(floor(cell / vec2(2.0, 1.0))) - 0.5) * 0.5;
  float drift = blobs(p / 3.5) * 5.5 - 0.6 + ragged;
  float field = blobs(p / 8.0 + 60.0) + ragged * 0.08;
  bool dirty = pile < drift || field > 1.0 - uDetail.y;
  if (dirty) {
    set(DIRT, clamp((clod > 0.05 ? 4 : 3) + grain(cell, uDetail.x), 1, 4));
    gLow = 0.05;
  }

  // Rust and oil.
  vec2 home = floor(p / 8.0);
  vec2 middle = (home + 0.2 + 0.6 * vec2(hash(home + 11.0), hash(home + 23.0))) * 8.0;
  float spot = length((p - middle) * vec2(1.0, 1.3)) + (valueNoise(p * 2.0) - 0.5) * 1.3;
  float size = 0.4 + 0.8 * hash(home + 37.0);
  float kind = hash(home + 5.0);
  if (spot < size && kind < 0.5) set(RUST, spot < size * 0.4 ? 3 : spot < size * 0.8 ? 2 : 1);
  if (spot < size && kind > 0.8) {
    set(DIRT, spot < size * 0.6 ? 0 : 1);
    gLow = 0.1;
  }

  // Small pieces of metal, only near the walls and the obstacles.
  if (pile < 5.0 && hash(floor(cell / vec2(2.0, 1.0)) + 90.0) < 0.035) {
    set(SCRAP, hash(cell) < 0.4 ? 2 : 1);
    gSoaks = 0;
  }
}

#endif

// `light` is 1 on a floor in the full light of the sun.
vec3 groundColor(vec3 light) {
  gLow = 0.0;
  gSoaks = 1;
  gLight = 1;
  look();

  // AIDEV-NOTE: Green is a safe measure of the light, because the sun, the ambient light and the lamps have it.
  int shift = light.g > 0.85 ? 0 : light.g > 0.35 ? -1 : -2;
  if (gLight < 1) shift = gLight;
  float wet = 0.0;
  if (gSoaks == 1) {
    shift += int(uToneShift);
    // 0 on the dry floor, 0.5 on the edge of a puddle, 1 in the puddle.
    float level = blobs(vWorld.xz / uPuddle.x) + gLow;
    wet = 0.5 * (step(1.0 - uPuddle.y, level) + step(1.05 - uPuddle.y, level));
    if (wet > 0.0) shift -= int(uPuddle.w);
  }
  vec3 color = uTones[gRamp.x + clamp(gTone + shift, 0, gRamp.y - 1)] * max(light, 1.0);

  // Each pair of pixel rows moves to the side by whole pixels, and some short dashes are missing.
  vec2 pixel = floor(gl_FragCoord.xy) + uGridCell;
  float row = floor(pixel.y / 2.0);
  float move = floor((hash(vec2(row, 7.0)) * 2.0 - 1.0) * uPuddle.z + 0.5);
  float dash = step(0.25, hash(vec2(floor((pixel.x + move) / 5.0), row)));
  ivec2 size = textureSize(uReflection, 0);
  ivec2 source = clamp(ivec2(gl_FragCoord.xy) + ivec2(int(move), 0), ivec2(0), size - 1);
  return color + texelFetch(uReflection, source, 0).rgb * uReflectionStrength * wet * dash;
}
