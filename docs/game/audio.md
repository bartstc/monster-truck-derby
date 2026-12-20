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
- A hidden tab stops the sound, because the frame loop stops there too.
- The sound goes directly to the output. The buses come with the second sound.

**Mute.** A button in the top right corner of a match mutes the sound. Its state is in `src/ui/stores/sound-store.ts`.
`game/` gives it to the audio layer. A reload of the page removes it.

## Landing

Phase 3 adds this sound. When the wheels touch the ground after a jump, the player hears a low thump, the compression of
the suspension and a short tire noise. The vertical speed at the contact sets the volume. A small bump makes no sound.

## Crashes

- Select the layers by the impulse of the `hit`: a low thump, then a metal crunch (±3 semitones at random), then glass
  and debris for heavy hits.
- "CRUSH!" and eliminations have an announcer line, with a cooldown of 3 s.
- The limit is 8 voices. Now a new sound is not played when all voices are busy.
- Each crash has a transient, a low boom, ringing sheet metal, debris and the echo of the arena. A landing uses lower
  metal for the frame and the suspension. All layers go through saturation and a compressor.
- Now the sounds come from code: [impact-sound.ts](../../src/audio/impact-sound.ts), with the values in
  `src/data/impact-sound.json`. The sim sends `landed` with the fall speed (D047). There is no announcer yet.

The randomness here uses `Math.random`, never the generator of the sim.

## Other Sounds

- **Tire squeal:** a loop. Its gain comes from the sum of `wheelSideImpulse`, only for wheels that touch.
- **Nitro:** a rush of gas at the start, and a roar while the boost is active. Phase 7 adds it.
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
