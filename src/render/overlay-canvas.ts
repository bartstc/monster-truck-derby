import { ART_H, ART_W, integerScale } from "./art-resolution";

/** Adds a 2D canvas with the art pixels over the scene. `fitOverlay` sets its size on the screen. */
export const createOverlay = (
  container: HTMLElement
): CanvasRenderingContext2D => {
  const canvas = document.createElement("canvas");
  canvas.width = ART_W;
  canvas.height = ART_H;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.imageRendering = "pixelated";
  canvas.style.pointerEvents = "none";
  // A layer of its own, so that a browser cannot draw it below the WebGL canvas.
  canvas.style.willChange = "transform";
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The browser has no 2D canvas");
  context.imageSmoothingEnabled = false;
  container.append(canvas);
  return context;
};

/** The same size as the canvas of the renderer. Returns the CSS pixels of one art pixel. */
export const fitOverlay = (
  { style }: HTMLCanvasElement,
  { clientWidth, clientHeight }: HTMLElement
): number => {
  const dpr = window.devicePixelRatio;
  const scale = integerScale(clientWidth * dpr, clientHeight * dpr) / dpr;
  style.width = `${ART_W * scale}px`;
  style.height = `${ART_H * scale}px`;
  return scale;
};
