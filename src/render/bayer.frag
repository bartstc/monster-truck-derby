float bayer2(vec2 p) {
  p = mod(floor(p), 2.0);
  return mod(3.0 * p.x + 2.0 * p.y, 4.0);
}

// The threshold of a pixel in a 4x4 pattern, between 0 and 1.
float bayer4(vec2 p) {
  return (4.0 * bayer2(p) + bayer2(p * 0.5) + 0.5) / 16.0;
}
