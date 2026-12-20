---
paths:
  - "public/assets/**"
  - "src/data/**"
  - "ASSETS.md"
---

# Assets and Data Rules

## Assets

- Accept only CC0, MIT, or royalty-free without attribution. CC-BY needs the approval of the dev and a credit in the game.
- Read the license page before you add a file. If you cannot verify the license, do not add the file. Report it.
- Put the files in `public/assets/<kind>/<pack>/` with the `License.txt` of the pack. The kinds are `models`, `audio`, `fonts` and `palettes`.
- Add a row to `ASSETS.md` in the same change.
- Models are GLB, low-poly, with clear outer edges. Remap their colors to the palette at import.

## Data

- Gameplay numbers are in `src/data/`. Put the unit in the key when it is not clear: `cooldownSeconds`, `maxSteerRad`.
- JSON has no comments. Explain a number in `docs/game/game-design.md` or `docs/game/physics.md`.
- A change of a value that the sim reads changes the golden hash. Say it in the report.
- Report each value that you changed, with the old value and the new value.
