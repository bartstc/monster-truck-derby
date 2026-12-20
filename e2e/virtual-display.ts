import { spawn } from "node:child_process";

// AIDEV-NOTE: On Linux, Firefox creates a WebGL context only with an X display, also in
// headless mode. The dev container and CI have none, so Playwright starts one for the run.
// eslint-disable-next-line import-x/no-default-export -- Playwright requires it for `globalSetup`.
export default async function startVirtualDisplay() {
  if (process.platform !== "linux" || process.env.DISPLAY) return;

  const xvfb = spawn(
    "Xvfb",
    ["-displayfd", "3", "-screen", "0", "1280x720x24", "-nolisten", "tcp"],
    { stdio: ["ignore", "ignore", "ignore", "pipe"] }
  );

  const display = await new Promise<string>((resolve, reject) => {
    xvfb.once("error", reject);
    xvfb.once("exit", () => reject(new Error("Xvfb stopped at startup.")));
    // Xvfb selects a free display and writes its number when it is ready.
    xvfb.stdio[3]?.once("data", (data: Buffer) =>
      resolve(data.toString().trim())
    );
  });
  process.env.DISPLAY = `:${display}`;

  return () => {
    xvfb.kill();
  };
}
