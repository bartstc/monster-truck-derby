uniform sampler2D uSource;
// One pixel to the right, or one pixel up.
uniform ivec2 uDirection;
// The first step multiplies the color with its alpha, the strength of the bloom.
uniform bool uUseAlpha;
uniform float uRadius;

const int REACH = 10;

void main() {
  ivec2 pixel = ivec2(gl_FragCoord.xy);
  ivec2 last = textureSize(uSource, 0) - 1;
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = -REACH; i <= REACH; i++) {
    float x = float(i) / max(uRadius, 0.1);
    float weight = exp(-2.0 * x * x);
    vec4 texel = texelFetch(uSource, clamp(pixel + uDirection * i, ivec2(0), last), 0);
    sum += texel.rgb * (uUseAlpha ? texel.a : 1.0) * weight;
    total += weight;
  }
  gl_FragColor = vec4(sum / total, 1.0);
}
