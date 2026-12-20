# Audio

The audio layer uses Web Audio directly. It reads `SimEvent`s and the interpolated state. It never changes the sim.

## Buses

One `AudioContext`: `master → {music, sfx, engine, ui}`. Each bus has a gain. The master has a compressor, because many
crashes at the same time clip.

Browsers block audio before the first input of the user. Create or resume the `AudioContext` on the first key or click.

## Engine Sound

The rpm is not real: `rpm = idle + (|wheelSpeed| / maxSpeed) · (redline − idle)`, with a short decrease at every 30% of
the range, like a gear change.

- **Phase 1:** a synthesizer. The firing frequency of a four-stroke engine is `rpm / 60 × cylinders / 2`. A V8 at
  1000 rpm has 66.7 Hz. Use a sawtooth, a lowpass that opens with the throttle, and noise.
- **Phase 7:** 4–6 loops at different rpm. Crossfade the two nearest loops, and change the pitch of each by
  `rpm / loopRpm`.

## Crashes

- Select the layers by the impulse of the `hit`: a low thump, then a metal crunch (±3 semitones at random), then glass
  and debris for heavy hits.
- "CRUSH!" and eliminations have an announcer line, with a cooldown of 3 s.
- The limit is 8 voices. A new sound replaces the oldest sound.

The randomness here uses `Math.random`, never the generator of the sim.

## Other Sounds

- **Tire squeal:** a loop. Its gain comes from the sum of `wheelSideImpulse`, only for wheels that touch.
- **Music:** a base and an intensity layer. Hits near the player increase the intensity, and it decreases in 4 s. A
  lowpass closes during hitstop. v1 has two loops: menu and battle.

## Sources

**Verify each license before you add a file.**

| Need                             | Candidate                                  | License                      |
| -------------------------------- | ------------------------------------------ | ---------------------------- |
| UI sounds, pickups, placeholders | ZzFX (a small synthesizer, no files)       | MIT                          |
| UI sounds, impacts               | Kenney audio packs                         | CC0                          |
| Metal, glass, impacts, crowd     | Sonniss GDC Game Audio Bundle              | Royalty-free, no attribution |
| Music                            | OpenGameArt and itch.io, with a CC0 filter | Check each track             |

Do not distribute the Sonniss sounds as a library. Write the license version and the download date in `ASSETS.md`.

ZzFX is not installed. The engine sound of Phase 1 is a Web Audio synthesizer and does not need it.
