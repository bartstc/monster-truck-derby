uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform highp sampler3D uLookup;
uniform float uBloomStrength;
uniform float uExposure;

void main() {
  ivec2 pixel = ivec2(gl_FragCoord.xy);
  vec3 light = texelFetch(uScene, pixel, 0).rgb + texelFetch(uBloom, pixel, 0).rgb * uBloomStrength;
  vec3 color = sRGBTransferOETF(vec4(clamp(light * uExposure, 0.0, 1.0), 1.0)).rgb;
  ivec3 size = textureSize(uLookup, 0);
  // The result is already in sRGB.
  gl_FragColor = texelFetch(uLookup, min(ivec3(color * vec3(size)), size - 1), 0);
}
