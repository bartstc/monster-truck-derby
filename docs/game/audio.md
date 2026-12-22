# Audio

The audio layer uses Web Audio directly. It reads `SimEvent`s and the interpolated state. It never changes the sim.

## Buses

One `AudioContext`: `master → {music, sfx, engine, ui}`. Each bus has a gain. The master has a compressor, because many
crashes at the same time clip.

Browsers block audio before the first input of the user. Create or resume the `AudioContext` on the first key or click.

## Engine Sound

The rpm is not real: `rpm = idle + (|wheelSpeed| / maxSpeed) · (redline − idle)`, with a short decrease at every 30% of
the range, like a gear change.

- **Phase 1:** a synthesizer (D037). The firing frequency of a four-stroke engine is `rpm / 60 × cylinders / 2`. A V8 at
  1000 rpm has 66.7 Hz.
- **Phase 7:** 4–6 loops at different rpm. Crossfade the two nearest loops, and change the pitch of each by
  `rpm / loopRpm`. The dev said that the synthesizer does not sound dangerous enough. The goal is a deep, loud and rough
  engine.

**Recorded loops.** [recorded-loops.ts](../../src/audio/recorded-loops.ts) plays real loops next to the synthesizer. The
list is `recorded.loops` in `src/data/engine-sound.json` (`url` and `rpm` of each file, in ascending order). It has 6
loops of a "Monster 540" engine: 800, 1160, 1640, 2400, 3400 and 4600 rpm. The two loops next to the rpm play together
with an equal-power crossfade ([loop-weights.ts](../../src/audio/loop-weights.ts)). Each loop has the pitch
`rpm / loopRpm`, limited by `maxPitchShare`. The recorded layer goes around the distortion. `synthShare` sets how much
of the synthetic pulses stays. All files must have the same length. Use Ogg Vorbis, and WAV as a fallback for Safari
before 18.4. Put the files in `public/assets/audio/<pack>/`, and add a row in `ASSETS.md` for each file.

**How the loops are made.** The loops come from the open-source engine-sim (MIT), not from a recording:

- The engine script is a copy of its GM LS script with a 540 ci V8: bore 4.5 in, stroke 4.25 in, a camshaft of 276°/282°
  at 0.050 in with a lobe separation of 106° (the lope), 0.760 in lift, large ports and open headers of 30 and 36 in. It
  makes about 1000 ft·lb and 840 hp at 4600 rpm. engine-sim has no supercharger, so the synthesizer keeps the blower
  whine.
- A headless build of engine-sim holds each rpm with its dyno for 4 s, then records. The throttle is 0.12 at 800 rpm,
  0.35 at 1160, 0.7 at 1640 and 1.0 above.
- Each loop is 3 s. That is an integer number of engine cycles at each rpm (`rpm / 20`), so the seam has a 0.1 s
  crossfade with no phase jump. All loops have the same RMS level.
- The neighbor loops are at most 1.45× apart, so `maxPitchShare` 0.2 covers each gap.

The synthesizer makes one loop of 32 engine cycles at the start. Each cylinder gives a pulse with noise, in the firing
order 1-8-4-3-6-5-7-2. One bank is quieter, and each pulse has a small random change. The chain is:

```text
pulses + band noise + sub (pitch = rpm) → distortion → exhaust resonances → lowpass → volume → compressor
blower whine (pitch = rpm) ──────────────────────────────────────────────────────────↗
```

- Each pulse rings in the pipe for a short time. Without the ring, the pulses flap and the engine sounds like a fart.
- The noise is a band near 1.8 kHz, so it hisses. The sub is one octave below the firing frequency.
- The resonances do not move with the rpm, because the exhaust pipe does not change its size.
- The throttle adds rpm, distortion and high frequencies. While the truck brakes, the engine has no load.
- The maximum speed for the rpm is the top speed with boost, so nitro still makes the pitch higher.
- The values are in `src/data/engine-sound.json`. The tuning panel changes `mix` live. `loop` needs a new match.
- **Monster truck layers.** All values are in `mix`.
  - `lope*`: a slow swell of the pulses at idle, like a big camshaft. It fades out with the throttle.
  - `crackleShare`: five clean noise pops after a lift of the throttle above 30% of the top speed.
  - `rumbleShare`: a low rumble (lowpass 110 Hz) that grows with the square of the speed.
  - `limiter*`: a square cut of the volume at 16 Hz at the top speed with the throttle open.
  - A sharper pulse (`attackShare`, `decayShare`) gives the bark. A louder sub and blower whine give weight.
- A hidden tab stops the sound, because the frame loop stops there too.
- The sound goes directly to the output. The buses come with the second sound.

**Mute.** A button in the top right corner of a match mutes the sound. Its state is in `src/ui/stores/sound-store.ts`.
`game/` gives it to the audio layer. A reload of the page removes it. The sound is on by default.

In development, the bottom left corner shows the draw calls, the triangles and the CPU time of the draw, next to the
frame rate. This checks the "Render, CPU" limit of the budget. It does not show the GPU time.

## Landing

Phase 3 adds this sound. When the wheels touch the ground after a jump, the player hears a low thump, the compression of
the suspension and a short tire noise. The vertical speed at the contact sets the volume. A small bump makes no sound.

## Crashes

- A hit far from the player is quieter (`hearingMeters`, `farLoudness`). The impulse sets the rest: a bot match has a
  median of about 14000 and a 90th percentile of about 40000, so `hitImpulseForFull` was 45000. A playtest found the
  crashes flat, so it is now 30000.
- Select the layers by the impulse of the `hit`: a low thump, then a metal crunch (±3 semitones at random), then glass
  and debris for heavy hits.
- "CRUSH!" and eliminations have an announcer line, with a cooldown of 3 s.
- The limit is 8 voices. Now a new sound is not played when all voices are busy.
- Each crash has a transient, a low boom, ringing sheet metal, debris and the echo of the arena. A landing uses lower
  metal for the frame and the suspension. The synthetic layers go through saturation. Then all layers go to a compressor
  (−18 dB, 6:1) and the volume.
- The crash sound uses the `AudioContext` of the engine sound.
- **Contacts:** each hit has a contact key: the truck pair, or `-1 - e` for a wall hit of truck `e`. A second hit of the
  same key at the same time is the other truck of the pair, so it plays nothing. A long contact plays one crash: a hit
  of the same key within `contact.gapSeconds` (0.6) plays no crash. So a push sounds like one heavy hit (D068).
- **Ogg decode failure:** the other browser of the dev did not decode any Ogg file ("Decoding failed"). Then each crash
  played only the synthesizer, and the engine and the drive sounds played without recordings. The values above were
  tuned in that browser, so they were reset. The error now names the file.
- Now the sounds come from code: [impact-sound.ts](../../src/audio/impact-sound.ts), with the values in
  `src/data/impact-sound.json`. The sim sends `landed` with the fall speed (D047). There is no announcer yet.

- **Samples (D066, D068):** each crash also plays a recording from `samples` in `impact-sound.json`: the `crush` files
  of the crash lab (`public/assets/audio/crash-lab/crush/`), the choice of the dev. A `hit` selects the tier by the
  impulse: `light`, `medium` from `mediumImpulse` (8000), `heavy` from `heavyImpulse` (20000), `huge` from `hugeImpulse`
  (40000). The sim sends `wallHit` when a truck hits a wall or an obstacle at 3 m/s or more. A wall hit has about 3300
  N·s for each m/s, so the wall tiers have their own limits: `wallLight` below `wallMediumImpulse` (20000, about 6 m/s),
  `wall` below `wallHeavyImpulse` (50000, about 15 m/s), and `wallHeavy` above. These are the light, medium and huge
  files. The file is random in its tier. The lab files already have their pitch and room, so `pitchSemitones` is 0 and
  `reverbShare` is 0.1. Then the synthetic layers play at `synthShare` (0 now, so only the recording plays), and the
  synthetic glass stops, because the heavy files have glass. A tier that fails to load plays only the synthesizer.

- **Dev tools:** F4 or the panel button "Near huge hit" plays a crash with impulse 60000 at the player.

The randomness here uses `Math.random`, never the generator of the sim.

## Other Sounds

- **Tire squeal:** [drive-sound.ts](../../src/audio/drive-sound.ts), with the values in `src/data/drive-sound.json`. The
  sim has no side impulse in its state. So `tireSlip` takes the speed of the truck along its side axis, a braking truck
  and the handbrake, and scales the result by the wheels that touch. The sound is a sawtooth and a square tone with a
  stick-slip wobble, and a band of noise. The pitch follows the speed.
- **Nitro:** the same class. It sounds like a burner. The start of the boost has a low thump and a burst of flame that
  falls to a steady flame. The flame is a band of noise that flutters (two slow waves) and gets brighter during the
  boost. A high hiss and a low roar play while `boostActive` is true. The class uses the `AudioContext` of the engine
  sound, because a browser allows only a few.
- **Drive samples:** CC0 loops from `public/assets/audio/drive-cc0/` (`samples` in `drive-sound.json`). The drift loop
  follows `slide × sideways`, and the brake loop follows `slide × (1 − sideways)`. The flame loop plays while
  `boostActive` is true, and falls in `releaseSeconds`. The ignite one-shot plays at the start of the boost. When all
  three loops load, the synthesizer plays at `synthShare` (0 now). Each loop starts at a random point.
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
