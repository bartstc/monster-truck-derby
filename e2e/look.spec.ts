import neonNight from "../src/data/palettes/neon-night.json" with { type: "json" };

import { expect, test } from "./fixtures";

for (const weather of ["sunny", "rain", "night"]) {
  test(`draws the weather "${weather}" only with colors of the palette`, async ({
    page,
    menuPage,
    matchPage,
  }) => {
    // Without a GPU, the browser draws the match on the CPU.
    test.slow();
    await menuPage.goto();
    await menuPage.startMatch();
    await expect(matchPage.canvas).toHaveAttribute("width", "960");
    await matchPage.selectWeather(weather);

    // WebGL deletes the picture after each frame, so the copy must be in the same task as the draw.
    // The callback of this request runs after the draw, because the game requested its frame first.
    const readColors = () =>
      page.evaluate(
        () =>
          new Promise<string[]>((resolve) => {
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                const source = document.querySelector("canvas[width='960']");
                const copy = document.createElement("canvas");
                const context = copy.getContext("2d");
                if (!(source instanceof HTMLCanvasElement) || !context) {
                  resolve([]);
                  return;
                }
                copy.width = source.width;
                copy.height = source.height;
                context.drawImage(source, 0, 0);
                const { data } = context.getImageData(
                  0,
                  0,
                  copy.width,
                  copy.height
                );
                const colors = new Set<string>();
                for (let i = 0; i < data.length; i += 4) {
                  const rgb = [data[i], data[i + 1], data[i + 2]];
                  colors.add(
                    `#${rgb.map((byte) => byte.toString(16).padStart(2, "0")).join("")}`
                  );
                }
                resolve([...colors]);
              });
            });
          })
      );

    // The first frames can be empty, because the physics loads.
    await expect
      .poll(async () => (await readColors()).length)
      .toBeGreaterThan(5);
    const palette = [neonNight.ramps, neonNight.environment].flatMap((ramps) =>
      Object.values(ramps).flat()
    );
    const foreign = (await readColors()).filter(
      (hex) => !palette.includes(hex)
    );
    expect(foreign).toEqual([]);
  });
}
