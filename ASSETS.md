# Assets

Each file in `public/assets/` has a row in this table. The license rules are in
[`.claude/rules/assets.md`](.claude/rules/assets.md). The candidate sources are in
[`docs/game/audio.md`](docs/game/audio.md) and [`docs/game/rendering.md`](docs/game/rendering.md).

| Asset                                                                                   | Source URL                                                       | Author                | License | Downloaded | Modified?                                                          | Used in                                       |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | --------------------- | ------- | ---------- | ------------------------------------------------------------------ | --------------------------------------------- |
| `audio/drive-cc0/drift-squeal.ogg`                                                      | https://freesound.org/s/71739/                                   | audible-edge          | CC0     | 2026-12-21 | Yes: cut and normalized                                            | `src/data/truck-sounds.json` (`sounds.drift`) |
| `audio/crash-lab/crush/{light,medium,heavy,huge}-{1,2,3}.ogg`                           | synthetic, made for this project (generator not kept)            | made for this project | CC0     | 2026-12-22 | Yes: rendered from the lab layers                                  | `src/data/impact-sound.json` (`samples`)      |
| `audio/truck-lab/{nitro,brake,landing,backfire,explosion,scrape}-<layer>-<variant>.ogg` | synthetic, made for this project (`specs/truck-sound-lab/`)      | made for this project | CC0     | 2026-12-22 | Yes: rendered offline from the lab layers, one file for each layer | `src/data/truck-sounds.json` (`sounds`)       |
| `audio/full-send/{charge,launch}-{1,2}.ogg`                                             | synthetic, made for this project (`scripts/render-full-send.sh`) | made for this project | CC0     | 2026-12-22 | Yes: rendered from the nitro layers of `audio/truck-lab/`          | `src/data/power-sounds.json` (`fullSend`)     |
