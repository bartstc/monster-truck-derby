# Assets

Each file in `public/assets/` has a row in this table. The license rules are in
[`.claude/rules/assets.md`](.claude/rules/assets.md). The candidate sources are in
[`docs/game/audio.md`](docs/game/audio.md) and [`docs/game/rendering.md`](docs/game/rendering.md).

| Asset                                                                           | Source URL                                                              | Author                                               | License | Downloaded | Modified?                                                                          | Used in                                         |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------- | ------- | ---------- | ---------------------------------------------------------------------------------- | ----------------------------------------------- |
| `audio/engine-monster-540/monster-540-{800,1160,1640,2400,3400,4600}.{ogg,wav}` | https://github.com/ange-yaghi/engine-sim (generated with the simulator) | AngeTheGreat (simulator), generated for this project | MIT     | 2026-12-21 | Yes: rendered offline from a custom 540 ci V8 script, cut to 3 s loops, normalized | `src/data/engine-sound.json` (`recorded.loops`) |
