# Win rate of the trucks

The numbers to use when we balance the trucks. Date: 2026-12-23.

**Goal:** no type wins more than 24% of the decided matches. With 8 types, an equal share is 12.5%.

## Wins in 300 bot matches

Each match had one truck of each type.

| Truck           | Before Shatter | After Shatter |
| --------------- | -------------- | ------------- |
| Nomad           | 74 (26.1%)     | 74 (26.1%)    |
| Hades           | 38 (13.4%)     | 37 (13.0%)    |
| Bully           | 34 (12.0%)     | 36 (12.7%)    |
| Mammoth         | 33 (11.7%)     | 32 (11.3%)    |
| Thunder         | 28 (9.9%)      | 28 (9.9%)     |
| Hornet          | 26 (9.2%)      | 27 (9.5%)     |
| Frost           | 26 (9.2%)      | 25 (8.8%)     |
| Junkburner      | 24 (8.5%)      | 25 (8.8%)     |
| Decided matches | 283            | 284           |

## What we know

- Nomad won 15% before it got the instant push, and 26% after it.
- Shatter changed nothing that we can measure. Bots hit a frozen truck only 15 times in 300 matches.
- The shares come from bots. A player uses the powers in a different way.

## Changes after these matches

- The cooldown of Hidden Spikes (Nomad) is 17 s, and it was 14 s (D091). No matches ran after this change.

## To do

- [ ] Run 300 bot matches again and compare the share of Nomad with 26.1%.
- [ ] If Nomad is still above 24%, change one more value in `src/data/trucks/nomad.json`: `cooldownSeconds`,
      `maxReturnShare` or `pushRadius`. If `pushRadius` changes, also change `guard.maxDistance` in `src/data/ai.json`.
- [ ] Look at the weakest types: Frost, Junkburner, Hornet and Thunder.
