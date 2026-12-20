import { mergeConfig } from "vite";
import { coverageConfigDefaults, defineConfig } from "vitest/config";

import viteConfig from "./vite.config";

export default defineConfig((env) =>
  mergeConfig(
    viteConfig(env),
    defineConfig({
      test: {
        globals: true,
        globalSetup: "./test-globals.ts",
        coverage: {
          provider: "istanbul",
          reporter: [
            "text",
            "html",
            "json",
            ["lcov", { projectRoot: "./src" }],
          ],
          include: ["src/**/*.{ts,tsx}"],
          exclude: [
            "src/**/*.test.@(ts|tsx)",
            "src/test-lib/**",
            ...coverageConfigDefaults.exclude,
          ],
          reportsDirectory: "./coverage",
        },
        // AIDEV-NOTE: The file extension selects the environment. `*.test.ts` runs in node, so a
        // sim test fails when the sim touches the DOM. `*.test.tsx` runs in jsdom.
        projects: [
          {
            extends: true,
            test: {
              name: "unit",
              environment: "node",
              include: ["src/**/*.test.ts"],
            },
          },
          {
            extends: true,
            test: {
              name: "ui",
              environment: "jsdom",
              include: ["src/**/*.test.tsx"],
              setupFiles: ["./test-setup.ts"],
            },
          },
        ],
      },
    })
  )
);
