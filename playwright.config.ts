import { defineConfig, devices } from "@playwright/test";

// AIDEV-NOTE: Visual baselines are valid only from the pinned Playwright container
// (docs/tests/visual-testing.md), so `--update-snapshots` is refused anywhere else.
const isSnapshotUpdate = process.argv.some(
  (arg) => arg === "-u" || arg.startsWith("--update-snapshots")
);

if (isSnapshotUpdate && process.env.VISUAL_CONTAINER !== "1") {
  throw new Error(
    "Visual baselines are generated only in the pinned container: run `pnpm test:visual:update`."
  );
}

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/virtual-display.ts",
  fullyParallel: true,
  // AIDEV-NOTE: Without a GPU, each browser draws on all CPU cores. Parallel browsers time out or crash.
  workers: 1,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  /* A pass on retry is a flaky test — fail the CI build instead of hiding it */
  failOnFlakyTests: !!process.env.CI,
  reporter: "html",
  // No platform in the name: valid only because every comparison runs in the container.
  snapshotPathTemplate:
    "{testDir}/__screenshots__/{testFileName}/{arg}-{projectName}{ext}",
  expect: {
    toHaveScreenshot: { threshold: 0.2, maxDiffPixelRatio: 0.001 },
  },
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:5173",
    /* See https://playwright.dev/docs/trace-viewer */
    trace: "on-first-retry",
  },

  projects: [
    {
      name: "chromium",
      testIgnore: /.*\.visual\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "firefox",
      testIgnore: /.*\.visual\.ts/,
      use: { ...devices["Desktop Firefox"] },
    },
    {
      name: "visual",
      testMatch: /.*\.visual\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 960, height: 540 },
        deviceScaleFactor: 1,
        locale: "en-GB",
        timezoneId: "Europe/London",
        contextOptions: { reducedMotion: "reduce" },
      },
    },
  ],

  webServer: {
    command: "pnpm dev",
    url: "http://localhost:5173",
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000,
  },
});
