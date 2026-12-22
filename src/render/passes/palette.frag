uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform sampler2D uSurface;
uniform highp sampler3D uLookup;
uniform highp sampler3D uArenaLookup;
uniform float uBloomStrength;
uniform float uExposure;

void main() {
  ivec2 pixel = ivec2(gl_FragCoord.xy);
  vec3 light = texelFetch(uScene, pixel, 0).rgb + texelFetch(uBloom, pixel, 0).rgb * uBloomStrength;
  vec3 color = sRGBTransferOETF(vec4(clamp(light * uExposure, 0.0, 1.0), 1.0)).rgb;
  ivec3 size = textureSize(uLookup, 0);
  // The result is already in sRGB.
  // The small addition keeps a color that is exactly on the edge of a cell in its cell.
  ivec3 cell = min(ivec3((color * 255.0 + 0.5) / 256.0 * vec3(size)), size - 1);
  vec4 surface = texelFetch(uSurface, pixel, 0);
  bool arena = surface.w > 0.0 && surface.z < 3.0;
  gl_FragColor = arena ? texelFetch(uArenaLookup, cell, 0) : texelFetch(uLookup, cell, 0);
}
