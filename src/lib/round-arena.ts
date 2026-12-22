/** A round arena: a flat floor, a valley in the middle and a banked ring along the wall. Lengths are in meters. */
export interface RoundArena {
  /** The distance from the center to the wall. */
  radius: number;
  /** The ring slope in front of the wall. It starts flat and becomes steep (a parabola). */
  bankWidth: number;
  bankHeight: number;
  /** The round dip in the middle. Its edge is at floor level, and its center is `valleyDepth` lower. */
  valleyRadius: number;
  valleyDepth: number;
}

export interface ProfilePoint {
  radius: number;
  height: number;
}

/** The rings of the valley, and the rings of the bank. */
const VALLEY_RINGS = 12;
const BANK_RINGS = 12;

// AIDEV-NOTE: The sim and the renderer both build the round floor from this profile, so the collider and the picture
// agree. Only +, -, * and / are used here, because the sim calls this code (it must be deterministic).
/** The heights from the center to the wall, as points. The last two points are the vertical wall. */
export const roundArenaProfile = (
  round: RoundArena,
  wallHeight: number
): ProfilePoint[] => {
  const { radius, bankWidth, bankHeight, valleyRadius, valleyDepth } = round;
  const points: ProfilePoint[] = [];
  for (let i = 0; i <= VALLEY_RINGS; i++) {
    const t = i / VALLEY_RINGS;
    const smooth = t * t * (3 - 2 * t);
    points.push({
      radius: valleyRadius * t,
      height: -valleyDepth * (1 - smooth),
    });
  }
  const bankStart = radius - bankWidth;
  for (let i = 0; i <= BANK_RINGS; i++) {
    const u = i / BANK_RINGS;
    points.push({
      radius: bankStart + bankWidth * u,
      height: bankHeight * u * u,
    });
  }
  points.push({ radius, height: wallHeight });
  return points;
};

/** The height of the floor at a distance from the center. The mesh is a polygon that is close to it. */
export const roundFloorHeight = (round: RoundArena, radius: number): number => {
  const { bankWidth, bankHeight, valleyRadius, valleyDepth } = round;
  if (radius < valleyRadius) {
    const t = radius / valleyRadius;
    return -valleyDepth * (1 - t * t * (3 - 2 * t));
  }
  const u = (radius - round.radius + bankWidth) / bankWidth;
  return u > 0 ? bankHeight * u * u : 0;
};

export interface UnitPoint {
  cos: number;
  sin: number;
}

/**
 * Turns a profile around the Y axis. A first point at radius 0 makes one center vertex. The triangles face up, and the
 * vertical wall faces the center. The caller gives the circle, because the sim must use the deterministic sine.
 */
export const revolveProfile = (
  profile: readonly ProfilePoint[],
  circle: readonly UnitPoint[]
): { vertices: Float32Array; indices: Uint32Array } => {
  const steps = circle.length;
  const hasCenter = profile[0].radius === 0;
  const rings = hasCenter ? profile.slice(1) : profile;
  const offset = hasCenter ? 1 : 0;
  const vertices: number[] = hasCenter ? [0, profile[0].height, 0] : [];
  for (const { radius, height } of rings) {
    for (const { cos, sin } of circle) {
      vertices.push(radius * cos, height, radius * sin);
    }
  }
  const at = (ring: number, step: number) =>
    offset + ring * steps + (step % steps);
  const indices: number[] = [];
  if (hasCenter) {
    for (let j = 0; j < steps; j++) indices.push(0, at(0, j + 1), at(0, j));
  }
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let j = 0; j < steps; j++) {
      indices.push(at(i, j), at(i, j + 1), at(i + 1, j));
      indices.push(at(i, j + 1), at(i + 1, j + 1), at(i + 1, j));
    }
  }
  return {
    vertices: new Float32Array(vertices),
    indices: new Uint32Array(indices),
  };
};
