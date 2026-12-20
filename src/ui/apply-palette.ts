interface Palette {
  ramps: Record<string, string[]>;
}

/** Makes each palette color available in CSS as `--<ramp>-<index>`. */
export const applyPalette = (palette: Palette, element: HTMLElement) => {
  for (const [ramp, colors] of Object.entries(palette.ramps)) {
    colors.forEach((color, index) => {
      element.style.setProperty(`--${ramp}-${index}`, color);
    });
  }
};
