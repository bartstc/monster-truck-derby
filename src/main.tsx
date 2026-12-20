import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "@/app/App";
import "@/app/global.css";
import dusk from "@/data/palettes/dusk.json";
import { assertValue } from "@/lib/assert-value";
import { applyPalette } from "@/ui/apply-palette";

applyPalette(dusk, document.documentElement);

const root = document.getElementById("root");
assertValue(root);

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>
);
