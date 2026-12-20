import {
  HalfFloatType,
  NearestFilter,
  type RenderTargetOptions,
  WebGLRenderTarget,
} from "three";

import { ART_BORDER, ART_H, ART_W } from "../art-resolution";

const TARGET_W = ART_W + ART_BORDER * 2;
const TARGET_H = ART_H + ART_BORDER * 2;

/** A target at the art resolution plus the border. The default has HDR colors and no depth. */
export const createPixelTarget = (
  options: RenderTargetOptions = {}
): WebGLRenderTarget =>
  new WebGLRenderTarget(TARGET_W, TARGET_H, {
    magFilter: NearestFilter,
    minFilter: NearestFilter,
    type: HalfFloatType,
    depthBuffer: false,
    ...options,
  });
