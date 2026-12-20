uniform sampler2D uScene;
// The size of the picture without the border, in art pixels.
uniform vec2 uArtSize;
uniform float uBorder;
// The snap error of the camera, in art pixels.
uniform vec2 uSubpixel;
varying vec2 vUv;

void main() {
  vec2 artPixel = vUv * uArtSize + uBorder + uSubpixel;
  gl_FragColor = texelFetch(uScene, ivec2(floor(artPixel)), 0);
  #include <colorspace_fragment>
}
