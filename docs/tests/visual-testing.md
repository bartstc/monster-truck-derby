# Visual Regression Testing

This document gives the reasons for how we test appearance. It extends [README.md](./README.md). The
`test-building-blocks` skill (block `visual-test`) tells you how to write a visual test.

Audience: developers and AI agents who add visual tests or review changes to baselines.

## 1. What visual tests own

Visual tests find regressions that do not throw an error: a wrong palette color, a broken layout, a font that does not
load. Behavior tests cannot see these regressions.

They cover only **static screens**: the menu, the settings, the results. They do not cover a match. In a match, the
particles, the sub-pixel camera and the real time make each frame different, and the GPU has an influence on the pixels.

**Pixels are evidence, not assertions.** A screenshot shows that something looks different. It does not show why, and it
does not show if the screen works.

**How we make screenshots.** `pnpm test:visual` runs the Playwright project `visual`, which contains the `e2e/*.visual.ts`
files. Playwright starts the app and compares each screen with its baseline.

## 2. Which screens are visual

If the answer to one question is "no", do not add a visual test.

1. Is the screen static?
2. Is a probable regression invisible to behavior tests?
3. Will we fix it if it ships?
4. Is the design stable? Add the test after the design is ready, not during the look development.
5. Does somebody review the difference image?

The look of the 3D scene is a decision of the dev. For it, make a screenshot or a recording and show it. Do not commit it
as a baseline.

Phase 2 adds one related check that is not a screenshot comparison: it reads the pixels of a frame and proves that each
color is in the palette.

## 3. Determinism contract

The project `visual` guarantees these conditions:

- One browser (Chromium) in one environment: the pinned `mcr.microsoft.com/playwright` image. Its version is the same as
  the installed `@playwright/test` package.
- A viewport of 960×540, which is an integer multiple of 480×270. A device scale factor of 1.
- Locale `en-GB` and timezone `Europe/London`.
- Reduced motion. `toHaveScreenshot` also stops CSS animations.

A test waits for the last visible element before the screenshot. If a screen cannot meet the contract, it is not a
visual test. Never add retries or increase thresholds.

## 4. Baselines

- Baselines are in git, in `e2e/__screenshots__/<test file>/<name>-visual.png`. Review a baseline in the same way as code.
- Make baselines only in the container with `pnpm test:visual:update`. Font rendering is different on each OS. The config
  refuses an update outside the container.
- Change the image tag and the `@playwright/test` package in one commit.
- A baseline changes in the same PR as the UI change that caused it. The PR says why.
- When you delete or rename a test, delete its PNG manually.

## 5. Thresholds

The tolerance is global: `threshold: 0.2` and `maxDiffPixelRatio: 0.001`. Never increase it to make a red build green.

## 6. How to read a failure

CI uploads the expected, actual and difference images in the artifact of the visual job. A large difference is a real
change. Small spots around text usually come from the environment, so check the image version and the fonts first.

## 7. Review checklist

- [ ] You opened each changed PNG. The change is intended, and the PR says why.
- [ ] The baselines came from the container.
- [ ] No increase of tolerance.
- [ ] Old PNGs are removed.

## 8. References

- Playwright: [Visual comparisons](https://playwright.dev/docs/test-snapshots), [Docker](https://playwright.dev/docs/docker)
