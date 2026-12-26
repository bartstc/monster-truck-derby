// ESLint rules that enforce the layer boundaries and the determinism of the simulation.
// See docs/architecture.md and .claude/rules/simulation.md for the rules this enforces.

import boundaries from "eslint-plugin-boundaries";

const shared = ["data", "lib", "types"];

// AIDEV-NOTE: The layer table. Keep it in sync with the dependency table in docs/architecture.md.
const layers = {
  types: [],
  lib: ["types"],
  data: ["lib", "types"],
  sim: shared,
  net: ["sim", ...shared],
  input: ["sim", ...shared],
  render: ["sim", ...shared],
  audio: ["sim", ...shared],
  ui: shared,
  debug: ["sim", "render", ...shared],
  game: ["sim", "net", "input", "render", "audio", "ui", "debug", ...shared],
  app: ["game", "ui", ...shared],
};

const elements = Object.keys(layers).map((type) => ({
  type,
  pattern: `src/${type}`,
}));

const policies = Object.entries(layers)
  .filter(([, allowed]) => allowed.length > 0)
  .map(([type, allowed]) => ({
    from: { element: { type } },
    allow: [{ to: { element: { type: allowed } } }],
  }));

const testFiles = ["src/**/*.test.{ts,tsx}", "src/test-lib/**"];

const libraryOwners = {
  three: ["render", "debug"],
  "@dimforge/rapier3d-deterministic-compat": ["sim"],
  react: ["app", "ui"],
  "react-dom": ["app", "ui"],
  zustand: ["ui"],
  "lil-gui": ["debug"],
  "stats.js": ["debug"],
};

/** @param {string} layer */
const restrictedLibraries = (layer) =>
  Object.entries(libraryOwners)
    .filter(([, owners]) => !owners.includes(layer))
    .map(([name, owners]) => ({
      group: [name, `${name}/*`],
      message: `Only ${owners.map((owner) => `src/${owner}`).join(" and ")} can import ${name}. See docs/architecture.md.`,
    }));

const simGlobals = [
  "window",
  "document",
  "navigator",
  "localStorage",
  "performance",
  "requestAnimationFrame",
  "setTimeout",
  "setInterval",
  "Date",
];

// ECMAScript does not define the exact result of these functions, so browsers can differ.
const inexactMath = [
  "acos",
  "acosh",
  "asin",
  "asinh",
  "atan",
  "atan2",
  "atanh",
  "cbrt",
  "cos",
  "cosh",
  "exp",
  "expm1",
  "hypot",
  "log",
  "log10",
  "log1p",
  "log2",
  "pow",
  "sin",
  "sinh",
  "tan",
  "tanh",
];

/** @param {{ baseNoRestrictedSyntax: unknown[] }} options */
export function layersConfig({ baseNoRestrictedSyntax }) {
  return [
    {
      files: ["src/**/*.{ts,tsx}"],
      ignores: testFiles,
      plugins: { boundaries },
      settings: { "boundaries/elements": elements },
      rules: {
        "boundaries/dependencies": ["error", { default: "disallow", policies }],
      },
    },
    ...Object.keys(layers).map((layer) => ({
      files: [`src/${layer}/**/*.{ts,tsx}`],
      ignores: testFiles,
      rules: {
        "no-restricted-imports": [
          "error",
          { patterns: restrictedLibraries(layer) },
        ],
      },
    })),
    {
      files: ["src/sim/**/*.ts"],
      ignores: testFiles,
      rules: {
        "no-restricted-globals": [
          "error",
          ...simGlobals.map((name) => ({
            name,
            message:
              "The sim has no DOM and no real time. See .claude/rules/simulation.md.",
          })),
        ],
        "no-restricted-properties": [
          "error",
          {
            object: "Math",
            property: "random",
            message:
              "Use the seeded generator in src/sim/rng.ts. See .claude/rules/simulation.md.",
          },
          ...inexactMath.map((property) => ({
            object: "Math",
            property,
            message:
              "Not deterministic across browsers. Use src/sim/math/det.ts. See .claude/rules/simulation.md.",
          })),
        ],
        // AIDEV-NOTE: A later `no-restricted-syntax` replaces an earlier one, so the base
        // selectors are repeated here.
        "no-restricted-syntax": [
          ...baseNoRestrictedSyntax,
          {
            selector:
              "BinaryExpression[operator='**'], AssignmentExpression[operator='**=']",
            message:
              "`**` is Math.pow. Use src/sim/math/det.ts. See .claude/rules/simulation.md.",
          },
        ],
      },
    },
  ];
}
