---
title: Data File
category: Data
layer: data/
composedWith: sim-system, bot-behavior, render-pass
---

## Data File

A JSON file in `src/data/` with the numbers, colors, keys and positions that you tune: trucks, arenas, palettes, modes, bot difficulty. A change of balance is a change of data, so the reviewer sees only the numbers.

### Constraints

- If a playtest can change the value, it is data. Mathematical constants and limits that protect the code (for example, `MAX_FRAME`) stay in the code.
- Put the unit in the key when it is not clear: `invulnerabilitySeconds`, `maxSteerRad`. Use SI units.
- Use names, not positions: `"rust": [...]`, not the third array in a list.
- Functions get the data through a parameter. Only the module that connects the parts (`Sim`, `Renderer`, `Game`) imports the JSON file. Then a test can use its own values.
- TypeScript infers the type of a JSON import. Write an interface in the module that uses the data, not in `data/`. The compiler then reports a missing key.
- A file name is the id of the item: `data/trucks/default.json` is the truck `default`.
- A change of a value that the sim reads changes the golden hash. Report the old and the new values.

### Example

```json
{
  "baseDamage": 6,
  "minClosingSpeed": 3,
  "crushMultiplier": 2.5,
  "invulnerabilitySeconds": 0.4
}
```

```ts
// src/sim/sim.ts — connects the data to the system
import combatTuning from "@/data/combat.json";

resolveContacts(this.contacts, this.trucks, combatTuning, this.events);
```
