# Audio

The audio layer uses Web Audio directly. It reads `SimEvent`s and the interpolated state. It never changes the sim.

## Buses

[mixer.ts](../../src/audio/mixer.ts) has the one `AudioContext` of the page: `{music, sfx} → master → speakers` (D097).
`getMixer()` in [session-mixer.ts](../../src/game/session-mixer.ts) creates it at the first use, and connects it to the
sound settings. It lives as long as the page, so music can continue between the screens.

Each match has its own bus (`SfxBus`) into `sfx`. A pause makes this bus silent, and the end of the match disconnects it.
Each sound class gets the bus as its `destination`. The master has no compressor, because each class has its own.

Browsers block audio before the first input of the user. The mixer resumes the context at each key or click. A hidden tab
suspends it.

**Settings.** The button in the top right corner of each screen mutes everything. The "Music" and "Effects" sliders are on
the Sound page of the garage and in the pause menu. The gain is the square of the position. `src/ui/stores/sound-store.ts` has the values, and the
browser keeps them after a reload. The full volume and no mute are the defaults.

## Engine Sound

The rpm is not real: `rpm = idle + (|wheelSpeed| / maxSpeed) · (redline − idle)`, with a short decrease at every 30% of
the range, like a gear change. Each truck type has its own range (D100), for example 480–3300 rpm for Mammoth.

- **Phase 1:** a synthesizer (D037). The dev said that it does not sound dangerous enough.
- **Phase 7 (D069):** the "Big block" engine of the truck sound lab (`specs/truck-sound-lab/`), the choice of the dev.
  [engine-core.ts](../../src/audio/engine-core.ts) is a TypeScript copy of the lab engine. It makes each sample: the
  firing pulses of one of six cylinder layouts, the exhaust, the bark, a sub, the lope, the blower whine, the intake, crackle and dirt.
  [engine-worklet.ts](../../src/audio/engine-worklet.ts) runs it in an `AudioWorklet`, for the player only.
- [engine-sound.ts](../../src/audio/engine-sound.ts) sends the rpm and the load (the throttle) to the worklet each
  frame. The output goes through the limiter of the lab (−2 dB, 20:1) to the bus of the match.
- **One engine for each truck type (D100):** `trucks` in `src/data/truck-voices.json` has the layout, the rpm range, the
  `params` and the `trim` of each engine. The trim gives each engine the same loudness.
  [truck-voices.ts](../../src/game/truck-voices.ts) makes the tuning of the player truck from it.
- `src/data/engine-sound.json` has the values that all types share: the gears, `throttleShare` and `volume`. The gain is
  `volume` × `trim`. The `volume` 2.08 keeps the engine as loud as the old one, because the dev wants the engine
  noticeably louder than the other sounds. The tuning panel changes `mix` live.

In development, the bottom left corner shows the draw calls, the triangles and the CPU time of the draw, next to the
frame rate. This checks the "Render, CPU" limit of the budget. It does not show the GPU time.

## Landing

When the wheels of the player truck touch the ground after a jump, the "five" pad of the truck sound lab plays (D069):
a slam, the tires, the springs, a rattle and dirt. The fall speed of `landed` sets the volume, from `minFallSpeed` (3
m/s, no sound below) to `fullFallSpeed` (12 m/s). One of 3 variants plays at random.

## Crashes

- A hit far from the player is quieter (`hearingMeters`, `farLoudness`). The impulse sets the rest: a bot match has a
  median of about 14000 and a 90th percentile of about 40000, so `hitImpulseForFull` was 45000. A playtest found the
  crashes flat, so it is now 30000.
- Select the layers by the impulse of the `hit`: a low thump, then a metal crunch (±3 semitones at random), then glass
  and debris for heavy hits.
- "CRUSH!" and eliminations have an announcer line, with a cooldown of 3 s.
- The limit is 8 voices. Now a new sound is not played when all voices are busy.
- Each crash has a transient, a low boom, ringing sheet metal, debris and the echo of the arena. The synthetic layers go through saturation. Then all layers go to a compressor
  (−18 dB, 6:1) and the volume.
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

- **Truck sounds (D069):** [truck-sounds.ts](../../src/audio/truck-sounds.ts), with the values in
  `src/data/truck-sounds.json`. These are the pads of the truck sound lab that the dev chose. Each layer of a pad is a
  file in `public/assets/audio/truck-lab/`, rendered offline from the lab. The class mixes the layers as the lab player
  does: drive (a `tanh` shaper), pitch, and a force (0–1) for a hold sound. A larger force opens a lowpass, and makes the
  sound louder and a little higher. `trim` puts each pad at the loudness target of the lab.
  - **Nitro**: plays while `boostActive` is true, at force `nitroForce`. Each truck type has its own pad (D100): the levels
    in `trucks` and the shared `nitroLayers` of `src/data/truck-voices.json`. `scripts/render-nitro-layers.mjs` renders
    the layers from `specs/truck-voices-lab/`.
  - **Drift** (the old CC0 loop `drive-cc0/drift-squeal.ogg`, `plain`: no drive, lowpass or pitch change, the volume
    follows the force) and **brakes** ("plough"): [tire-slip.ts](../../src/audio/tire-slip.ts) finds the slide from
    the speed along the side axis, a braking truck and the handbrake. The drift force is `slide × sideways`, and the
    brake force is `slide × (1 − sideways)`. A sound starts at `startShare` (0.2) and stops below `stopShare` (0.12).
  - **Backfire** ("cannonp"): a lift of the throttle from `highThrottle` to `lowThrottle` above `minRpmShare` of the
    redline pops with the `chance` 0.5, at most one time in `cooldownSeconds` (1.5).
  - **Metal scrape** ("push"): plays while the hits and wall hits of the player continue. The sim has no contact state,
    so the scrape starts when hits came for `minContactSeconds`, and it stops `holdSeconds` after the last hit. The
    impulse sets the force (`fullImpulse`).
  - **Truck destroyed** ("fuel"): plays at each `eliminated` event, for each truck. A far truck is quieter
    (`hearingMeters`, `farLoudness`).
  - Nitro, drift, brakes, backfire, landing and scrape play only for the player truck. The class uses the
    limiter of the lab.
- **Trap sounds (D101):** [trap-sound.ts](../../src/audio/trap-sound.ts), with the values in `src/data/trap-sound.json`. All
  sounds come from code. Each pit and each truck that burns from a pit has a fire loop (`BurningSound`), which is louder near
  the player. A `trapHit` plays steel blows for the spikes, on top of the wall crash, or a whoosh for the pit.
  A barrel has a fuse sound (D103). Its explosion uses the sound of a destroyed truck.
- **Power sounds (D070, D071):** [power-synth.ts](../../src/audio/power-synth.ts) has the synth blocks.
  [power-sound.ts](../../src/audio/power-sound.ts) plays the `PowerRecipe` of a power: a loop while the power is
  loaded, charged or active, and a strike layer on top of the normal crash. Each power has a recipe file
  (`thunder-sound.ts`, `full-send-sound.ts`, `cryo-sound.ts`, `stampede-sound.ts`,
  `ignite-sound.ts`, `spikes-sound.ts`, `plow-sound.ts`, `sting-sound.ts`).
  The values are in `thunder-sound.json` and `power-sounds.json`.
  - **Loops:** each loop starts loud and grows only some 3 dB, so the engine does not hide it. The last 1 s has more
    events. The time of the loop is the load, charge or active time of the power.
  - **Thunder loop:** hum, spark-gap buzz, snaps and sputters. It plays while the punch of the player is loaded
    (`powerTicks` > 0). The strike of the player stops it in 20 ms. An end without a strike (the time) fades
    it in `fadeSeconds`.
  - **Thunder strike:** the normal crash of the `hit` event, plus 2 s of bolts (zaps of 60–160 ms at 4–8 kHz over a
    crackle bed). The bolts play for each `power` event of Thunder, quieter with the distance (`hearingMeters`,
    `farLoudness`). The engine ducks 5 dB for 0.5 s when the player strikes or is in the radius.
  - **The other powers (D071):** they play in the match with the same rules as Thunder. Cryo
    has no strike layer, so its `power` event plays no layer and does not duck the engine. Its second layer is the ice
    crack of Shatter (D090): a thump, low ice resonances and a snap. It plays on top of the crash, and the engine ducks
    when the player gives or takes the hit. The level is `strikeDb` of `cryo`. Nobody confirmed this sound. The Cryo loop is quiet on purpose, and it stops at the first punch, but Cryo stays active in the sim. The
    Stampede layer has `strikeDb` +6 dB, so it is louder than the other layers.
  - **Ignite (Hades, D075):** the loop is a burner: a roar, a jet, a crackle and a hiss. It plays only in the active
    time, so the telegraph is silent, and a punch does not stop it. The strike layer is a whoomph, a thump and a
    crackle. It plays only at a new fire from a punch, not when a crash passes the fire on.
  - **Full Send (Junkburner, D078, D079):** the charge and the launch are files in `public/assets/audio/full-send/`.
    `scripts/render-full-send.sh` renders them from the nitro layers, with a lower pitch, a sub layer and a 48 Hz kick. The
    loop is a burner that opens for the 0.3 s of the charge, and only the player hears it. The strike layer is the launch:
    a kick, a thick roar and a tail, about 10 dB louder than the nitro. It has no crash. The player also hears a cough when
    the power is ready, and a burner that goes out when a stun or a freeze stops the charge.
  - **Hidden Spikes (Nomad, D088):** it has no loop. The one sound plays at the press: a heavy steel hit, a thump from 130 to 42 Hz,
    a boom from 85 to 30 Hz and a long blast of air (D104). The second layer is a crunch at each hit on the spikes. The engine
    ducks 9 dB.
  - **Plow (Bully, D089):** the loop is a V8 roar with a quiet blower. The strike layer has a bark, a thump and a tire screech
    at the start of the active time. The second layer is a backfire at the end of Plow. The engine ducks 6 dB.
  - **Wrecking Ball (Demolisher, D092):** the loop is low moving air, loudest one time in each turn, with jerks of the chain. The
    strike layer is a blow on steel: a thump, damped steel modes, sheet metal that folds, and pieces that fall. The second layer is
    the warning: a lock, a diesel winch, oil noise and a chain that becomes tight. All metal is a sum of damped modes at random
    frequencies. The engine ducks 6 dB for 0.35 s at a hit of or on the player.
  - **Blades (Gladiator, D094):** the strike layer plays when the blades come out: a slide of steel, a clear ring and a clank. The
    loop is a thin steel hum with air noise. It becomes 3 dB louder in the 4 s, and only the player hears it. The second layer is a
    cut: a bite, sheet metal that tears from 5 to 1 kHz, and a thump. A third layer (`renderEnd`) plays when the blades go in. The
    engine ducks 3 dB for 0.2 s at the strike.
  - **Sting (Hornet, D087):** it has no loop. The one sound of 0.35 s plays at the press: an air whip from 800 to 4000 to
    1200 Hz, a short tire chirp at 1.5–3 kHz and a low layer below them. The engine ducks 3 dB for 0.15 s. All parts are
    synthetic.
  - **Burning trucks:** [burning-sound.ts](../../src/audio/burning-sound.ts) plays a quiet crackle on each burning
    truck for the full time of its fire. It is quieter with the distance, and silent from 30 m. The values are in
    `src/data/burning-sound.json`.
  - The class renders `takes` of each sound when it starts, and plays them in turn. The match renders the loop only
    for the power of the player, and the strike layer one time for each power of the trucks in the match.
  - **Bench:** the garage has a dev-only lil-gui panel ([power-sound-bench.ts](../../src/game/power-sound-bench.ts))
    for the power of the selected truck. It plays the loop, the strike (with a huge crash and the duck) and the full
    sequence, with the same calls as the match, over an optional idle engine.
- **Truck voice bench:** the garage has a second dev-only panel, on the left
  ([truck-voice-bench.ts](../../src/game/truck-voice-bench.ts)). It plays the proposed engine and nitro of the selected truck
  from `specs/truck-voices-brief.md`: two or more versions and a copy of the sound of today. It starts
  with the versions in `PICKS` of `trucks.js`, which the dev selected. Only the buttons of the
  panel start a sound. The keys do nothing here. The panel has the sliders of the lab, and it copies the result for all trucks. The browser keeps the
  changes. The bench runs the files in `specs/truck-voices-lab/`, so it does not show without that folder. The match uses the
  selected versions from `src/data/truck-voices.json`, so a change in the panel does not change the match.

- **Garage test:** the `Test the truck` button in the setup list ([test-drive.ts](../../src/game/test-drive.ts)) plays the engine and
  the sounds of the match for the selected truck. `W` and `S` drive, `Shift` is the nitro, `E` is the power without a
  cooldown, and `Esc` ends the test. The truck stays in its place, and the sim does not run. The values are in
  `testDrive` of `src/data/garage.json`. The truck voice bench is silent in the test.

## Music

There are two tracks. The research and the full list of cues are in `specs/music.md`. The other cues do not exist.

- **Menu:** "Funked Up" by Joth, CC0 (D099). It is a loop of 24 bars at 87 BPM, without an opening, at −18 LUFS.
- **Arena:** "Boss Battle #9 [Metal]" by nene, CC0 (D098). All arenas use it. The opening (8 bars) plays one time, and then
  the loop (20 bars) repeats, at 113 BPM. It has approximately −16 LUFS.

**The files.** Each track has an Opus file, and an AAC file for Safari before 18.4. The loop points are 0.1 s after the
musical seam, and each file has 0.2 s of the loop start again at its end. Thus the delay of a codec makes no gap.

**The player.** [music-director.ts](../../src/audio/music-director.ts) plays one track at a time.
The garage starts the menu track, and a change of the arena does not start it again. The browser permits sound only after
the first click or key, and the title screen waits for it (D110). The arena track starts with the countdown, while the menu track fades out.
`getMusic()` in [session-music.ts](../../src/game/session-music.ts) keeps the decoded files.

**The intensity** ([music-intensity.ts](../../src/audio/music-intensity.ts)) is 0..1. It changes only the arena track. It is the sum of three parts:

- the share of the eliminated trucks (0.5). It is always 0 in a match that starts with two trucks.
- the heat (0.3): hits in 25 m from the player in the last 6 s. Four hits give the full heat.
- the danger (0.2): the missing HP of the player, only below 50% HP.

It selects one of three levels: `calm`, `fight` and `chaos`. A higher level is brighter and louder. A level goes down only
after 12 calm seconds, and there are at least 3 s between two changes.

- **Pause:** the music continues with a lowpass at 700 Hz, and 8 dB quieter.
- **The player is eliminated:** the music has the `calm` gain and a lowpass at 1200 Hz. The distance of the
  effects is from the watched truck, and the engine is silent (D107).
- **End of the match, restart or quit:** the music fades out in 0.8 s.

The values are in `src/data/music.json`. The tuning panel changes `musicMix`, `musicLevels`, `musicIntensity` and
`musicFades` live.

## Sources

**Verify each license before you add a file.**

| Need                             | Candidate                            | License                      |
| -------------------------------- | ------------------------------------ | ---------------------------- |
| UI sounds, pickups, placeholders | ZzFX (a small synthesizer, no files) | MIT                          |
| UI sounds, impacts               | Kenney audio packs                   | CC0                          |
| Metal, glass, impacts, crowd     | Sonniss GDC Game Audio Bundle        | Royalty-free, no attribution |

Do not distribute the Sonniss sounds as a library. Write the license version and the download date in `ASSETS.md`.

ZzFX is not installed. The engine sound of Phase 1 is a Web Audio synthesizer and does not need it.
