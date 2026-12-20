import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "@/app/App";
import "@/app/global.css";
import neonNight from "@/data/palettes/neon-night.json";
import { assertValue } from "@/lib/assert-value";
import { applyPalette } from "@/ui/apply-palette";

applyPalette(neonNight, document.documentElement);

const root = document.getElementById("root");
assertValue(root);

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>
);
