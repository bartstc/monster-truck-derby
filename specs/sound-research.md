# Heavy Crash Sound for "Monster Truck Derby": Diagnosis, Methods and Build Plan

The most likely cause of the failure is the mix chain, not the samples: the crash bus compressor (−18 dB, 6:1, with the browser's hidden automatic makeup gain) flattens every gain change and every tier difference, and most judged hits are far bot hits played 15–22 dB down under a loud, compressed engine in the same 60–500 Hz band. The recommended path is: first fix gain staging in one shared AudioContext (no per-bus compressors, one master safety limiter, event-driven engine duck), and test that with the current samples; then replace single samples with offline-rendered, layered tier banks (transient + pitched-down big-metal body + harmonic low thump + crunch + long debris tail) from Sonniss GDC and CC0 sources.

## TL;DR

- **Main causes (high confidence):** the 6:1 compressor with automatic makeup gain undoes every volume increase and erases the difference between medium and huge hits; distance attenuation makes most hits (bot vs bot, beyond 30 m) about 15–22 dB quieter; bodies of about 40 ms are too short for loudness to build up; and lowpassed or sub-only bass sits under the engine or below what laptop speakers can play.
- **Do this first:** build one AudioContext with an engine, sfx and master bus, bypass the crash compressor, add one master limiter, duck the engine by 6–10 dB for 0.3–0.6 s on big hits, and play a near, huge hit through the current CC0 files on a dev listening page. Change one variable at a time.
- **Then:** render 4 tiers (light, medium, heavy, huge) offline with ffmpeg. Each one is 0.3–2.5 s long, has its main energy at 150 Hz–4 kHz, and has saturated low harmonics so laptops hear the weight. Use Sonniss GDC 2015 "Car Destruction" (Coll Anderson), "Docks" and "Jaws of Life" plus CC0 Freesound/Kenney files. Make the huge tier rare and much bigger: add layers and length, not only gain.

## Key Findings

### 1. The compressor explains "louder did nothing" (strong evidence)

- The W3C Web Audio spec says the DynamicsCompressorNode applies a fixed makeup gain: "Let full range makeup gain be the inverse of full range gain. Return the result of taking the 0.6 power of full range makeup gain." There is no switch to turn it off. A W3C issue (#2639) asks to make it adjustable, which confirms that it is fixed today.
- WebKit source has the same code: `fullRangeMakeupGain = powf(fullRangeMakeupGain, 0.6f)` with the comment "Empirical/perceptual tuning."
- [Inference, computed from the spec formula with a hard knee] For the crash bus (−18 dB, 6:1), a 0 dBFS input comes out at about −15 dB. The full-range gain is −15 dB, so the hidden makeup gain is about +9 dB. The engine compressor (−20 dB, 4:1) gives the same result, about +9 dB. Both buses are boosted and squashed. The exact value depends on the knee setting you use.
- At 6:1, +12 dB more input (volume 1 → 4) gives only about +2 dB more output above the threshold. This matches "B: … volume 1.0→1.8→4 … Still the same."
- The same compressor squashes tier contrast. The median hit (impulse 14000) gets gain 0.15 + 0.85 × 14000/30000 ≈ 0.55. The 90th-percentile hit (40000) gets about 1.28 (if not clamped). That is +7.4 dB raw, but only about +1.2 dB after a 6:1 compressor. [Inference] Huge hits therefore sound like medium hits.
- The spec's reference graph includes a 6 ms pre-delay ("delayTime: 0.006") for look-ahead. The default attack is 0.003 s, release 0.25 s, threshold −24 dB, knee 30 dB, ratio 12 (W3C spec and MDN). A 3 ms attack lets part of the transient through, and then the body is pushed down. This is the opposite of what a heavy crash needs.

### 2. Masking and duration explain "muffled" and "quiet" (strong evidence)

- Loudness integrates over time. US Patent 8,144,882 ("Sound tuning method", USPTO) summarizes the psychoacoustic data: "The sound level of a pulse of duration of 20 ms must be increased by 10 dB compared with the sound level of a pulse of duration 200 ms in order to trigger the identical sound intensity sensation. Above 200 ms pulse duration, the loudness of a tone pulse is independent of its duration." A Duke University teaching handout (Physics 36/Music 36, Handout 7) gives the same rule: "the 'ear' averages sound energy over about 0.2 s (200 ms)", with "loudness level increasing by 10 dB when the duration is increased by a factor of 10." A body that decays in about 40 ms loses roughly 7 dB of loudness compared with a 200 ms body at the same peak.
- Test A put the body under 600 Hz. That is inside the engine's 60–500 Hz band, where the constant engine masks it. The result was "muffled, I barely hear it." This fits simultaneous masking: a steady masker in the same critical bands raises the threshold for the target.
- Test D ducked the engine by −70% for 0.6 s and got "It makes sense, but so quiet." This shows that ducking works for clarity, but the crash level itself was still held down by the crash bus chain and the distance factor.

### 3. Small speakers cannot play the 32–75 Hz sub (likely; device unknown)

- Small loudspeakers attenuate deep bass strongly. Bass-enhancement systems use the "missing fundamental" effect: listeners hear the fundamental pitch from its harmonics even when the fundamental is absent. US Patent 5,930,373 (Shashoua et al., Waves Ltd., 1999, the patent behind MaxxBass) claims a "Harmonics generator… capable of generating, for each fundamental frequency within the low frequency range of interest" a series of harmonics. This is why virtual-bass systems on laptops and phones generate harmonics with a nonlinear device.
- The synth sub (75→32 Hz) in test A was probably close to silent on a laptop. [Inference] Weight on small speakers must come from 80–300 Hz harmonics and 300 Hz–2 kHz "body" energy, not from a pure sine sub.

### 4. Craft: what professionals do

- **Burnout (Ben Minto, Designing Sound interview):** early crashes were "purely component based and physics driven … a series of individual events which resulting in a sound collage. And while this was 'right' … it didn't often sound very good." Later, Criterion used "crash streams": "a stereo (!) high quality long initial impact followed by 30 seconds of generic car mangling, creaks, strains, wronks etc." The volume was "modulated in relation to the crash's intensity and filled in the gaps between the individual one shots." Sources moved from library material to custom "scrapyards, car drops etc." For variety they made "20 variants" per crash bank and swapped banks between crashes.
- **Lesson:** a heavy crash is a long, dense event with a big initial impact and a tail of mangling. It is not one short sample. A per-hit "bed" or tail that scales with intensity is more convincing than more one-shots stacked at the same instant.
- **Layers (A Sound Effect, "Road Rage" library description):** "A convincing crash is built from layers: impact, resonance, debris, and structural settling." This matches the brief's transient / body / sub / crunch / tail model.
- **BeamNG.drive:** its developers moved crash playback to FMOD to "increase the number of samples used, and allow us to modify them more in real time". In the same Steam thread, players complained that a later sound set sounded like "plastic … empty milk jugs" and repeated "8 or 9 times." Low variety and plastic-sounding sources are a known failure even in a big title.
- **Wreckfest:** players and reviewers praise its collision audio ("probably best collision audio I've heard in any game", Steam user; "satisfying metallic cacophony", DSOGaming). These are opinions, not design data. No primary Bugbear crash-design source was found. [Unverified] For Wreckfest 2, Bugbear's dev blog describes a dynamic mix that changes "based on which camera view or angle is active," but it does not describe crashes.
- **Why a pipe sounds like a pipe [Inference, physics of modal vibration]:** a thin tube has few, widely spaced, lightly damped modes in the high-mid range, so it "rings" at one pitch. A large steel body has many dense, inharmonic modes reaching down to low frequencies, strong damping from joints and bending, and many micro-impacts over 100–500 ms (panels, frame, debris). To sound big, a sample needs (a) energy below about 400 Hz in the body, (b) no single dominant ringing pitch, and (c) density over time. Pitching down large metal recordings by 3–7 semitones (with the matching slowdown) lowers the modes and lengthens the decay. This is a standard trick, but it also smears the transient, so keep a separate, unpitched transient layer.

### 5. Mix models: HDR audio

- DICE (Frostbite, GDC talk "HDR Audio – Adaptive mixing"): "Prioritize, instead of compete for dynamic range. Play the right sounds, not all sounds." Also: "HDR Audio is not compression … works on logical loudness values and does not touch the actual audio waveform." The summary line: "Make Loud sounds sound loud, and quieter sounds sound as loud as loud sounds."
- Wwise HDR: the ducking is set by "the top of the HDR Window, which is essentially the highest active Voice Volume at any given time" (Audiokinetic blog). Distance attenuation feeds directly into it.
- Rev Dr Bradley Meyer ("HDR Audio in Wwise: Best Practices (so far)", Game Developer, 23 May 2013): keep the HDR bus "around −12 to −18 dB" for headroom, and "Keep you game averaging around -23 LUFS/LKFS (based on a minimum of 30 minutes of gameplay)."
- [Inference] For this game, a small "logical loudness" system is enough. Each event gets a loudness value. The loudest active event sets the engine and other SFX ducking. Quiet far events are culled when a huge hit plays.

### 6. Game feel

- Jan Willem Nijman's "The Art of Screenshake" (Vlambeer, INDIGO 2013) is the common reference. It stacks hit-stop, screen shake and feedback onto a flat prototype. A secondary guide (swordarcade.xyz, "Game Feel: Hit-Stop and Screen Shake") gives "35 milliseconds for a light hit, 70 for a heavy, 90 for a perfect strike," and says that past about 120 ms it "starts reading as a dropped frame." Masahiro Sakurai's video "Stop for Big Moments" covers the same idea. These values come from secondary blogs and are not measured for vehicles.
- Burnout used a "focusing of the mix" in boost and pushed music "louder and distorted". This is the same principle as an engine dip on huge hits.

## Diagnosis Table

| #   | Hypothesis                                                        | Evidence                                                                                           | Confidence              | Quick test                                                                                                                      |
| --- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Crash compressor (6:1 + auto makeup) undoes gain and erases tiers | Spec makeup formula; math gives about +9 dB makeup and +12 dB in → about +2 dB out; matches test B | High                    | Bypass the compressor (connect bus → destination via a 0.5 gain). Play median vs 90th-pct hit. Expect about 7 dB of difference. |
| 2   | Distance attenuation: judged hits are mostly far bot hits         | Factor 0.15 = −16.5 dB; median far hit ≈ 0.55 × 0.15 ≈ −21.7 dB                                    | High                    | Log the distance and gain of every played hit for 1 match. Count how many are > 30 m.                                           |
| 3   | Masking by engine at 60–500 Hz                                    | Test A (lowpass 600 Hz) → "barely hear"; masking theory                                            | High                    | On the listening page, mute the engine. If the crash becomes clearly heavier, masking is a major factor.                        |
| 4   | Bodies too short (≈40 ms)                                         | Temporal integration: 20 ms needs +10 dB vs 200 ms                                                 | High                    | Same peak level, 40 ms body vs 250 ms body. Measure momentary LUFS. Expect 5–8 dB difference.                                   |
| 5   | Sub 32–75 Hz inaudible on device                                  | Small-speaker bass roll-off; missing-fundamental research                                          | Medium (device unknown) | Ask the device. Play a 50 Hz sine and a 150 Hz sine at the same level on that device.                                           |
| 6   | Two AudioContexts                                                 | No shared bus, duck or limiter; two outputs sum after the browser                                  | Medium                  | [Unverified] that it causes clipping. Test: move crashes into the engine context only and compare.                              |
| 7   | Free car-crash recordings are small objects and ring like pipes   | The developer's description; Kenney "heavy metal" impacts are under 0.4 s                          | Medium                  | Spectrum check: one dominant peak above 500 Hz with a long ring = "pipe".                                                       |
| 8   | Cinematic impacts sound like trailers                             | Test D "makes sense" but trailer-like                                                              | Medium                  | Use them only for the huge tier's low thump layer, never as the whole sound.                                                    |
| 9   | Blind, multi-variable iterations                                  | B, D and E each changed 2–4 things                                                                 | High                    | Process fix: one variable per build, A/B page.                                                                                  |
| 10  | Files too hot, no crest factor left                               | Files at −13 to −16 dB mean, 0 dB peak; crest factor ≈ 13–16 dB is moderate for impacts            | Low–Medium              | Measure the peak-to-short-term-loudness ratio per file with ffmpeg ebur128. Under 10 dB means it is over-limited.               |
| 11  | Sample peak vs LUFS confusion                                     | Peak-normalized files of different length differ a lot in loudness                                 | Medium                  | Normalize candidates to the same momentary LUFS before comparison.                                                              |
| 12  | Output clipping at destination                                    | Test E (tanh, ×4) → "terrible"; B put ×4 before a limiter                                          | Medium                  | [Unverified] for the current build. Add an AnalyserNode before the destination and log peaks > 1.0.                             |
| 13  | tanh saturation on the bus distorts everything                    | E removed peaks of engine and crash alike                                                          | High (for E)            | Keep saturation only on the low-thump layer, with 4x oversampling.                                                              |
| 14  | Wrong hits judged / no contrast                                   | The developer hears mostly far or medium hits; huge tier capped at 30000                           | Medium                  | Add a dev hotkey that triggers a near huge hit at the player.                                                                   |

## Methods (in recommended order)

### Method 1 — Fix the mix architecture first (no new assets)

- **How it works:** one AudioContext. Buses: master → limiter → destination; engine, sfx (crashes, drive), ui, music feed master. Remove the crash and engine compressors. Duck the engine by event-driven gain automation.
- **Reason:** finding 1 says gain changes cannot work through the current chain. Without this fix, no new sample can be judged.
- **Risk:** the engine was tuned with ~9 dB hidden makeup gain; removing the compressor makes it quieter and less dense. Re-set the engine bus gain once, by ear.
- **Effort:** about 150–250 lines in 2–3 files. Ask the developer first because it touches the engine audio.

### Method 2 — Offline-rendered composite tier banks (main recommendation)

- **How it works:** use ffmpeg in the container to layer, pitch, filter and fade source files into 4 tiers × 4–6 variants. Ship as Ogg (with a fallback). At runtime play 1 file per hit plus an optional tail.

| Layer                 | Start      | Length / envelope                                          | Band                                                    | Level (rel. peak) | Source idea                                                                                 |
| --------------------- | ---------- | ---------------------------------------------------------- | ------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------- |
| Transient / crack     | 0 ms       | 5–20 ms, instant attack                                    | highpass 1.5 kHz, energy 2–8 kHz                        | 0 dB              | Kenney impactPlate_heavy, metal hit, unpitched                                              |
| Body / "wronk"        | 0–5 ms     | attack < 5 ms, decay 200–400 ms (heavy), 600–900 ms (huge) | 80 Hz–1.5 kHz, peak 150–600 Hz                          | −3 dB             | Container hit (Sheyvan 569411), Coll Anderson "Car Destruction", pitched −3 to −7 semitones |
| Low thump + harmonics | 0 ms       | 120–250 ms, pitch drop 90→45 Hz                            | fundamental 45–90 Hz plus saturated harmonics 90–300 Hz | −4 to −6 dB       | Synth sine + tanh (4x oversample) or a cinematic low hit, lowpass 300 Hz                    |
| Crunch / tear         | 10–30 ms   | 150–400 ms, irregular                                      | 800 Hz–6 kHz                                            | −6 dB             | Scrap metal (SamsterBirdies 587443), Jaws of Life metal destruction                         |
| Debris / settle tail  | 100–200 ms | 0.5–2 s, falling density                                   | 2–10 kHz, thin lows                                     | −12 to −15 dB     | Scrap rattles, small debris; creaks for the huge tier                                       |

- **Tier lengths:** light 250–400 ms (transient + short body), medium 400–700 ms, heavy 0.7–1.2 s, huge 1.5–2.5 s (all layers, longest tail).
- **Pre-impact gap:** the sim fires at impact, so you cannot add silence before. Instead, cut the engine within 5–10 ms at impact. [Inference] The sudden drop works as the "gap".
- **Reason:** matches the Burnout lesson (long impact + mangling tail), the temporal-integration data, and the masking data (most energy above 500 Hz, harmonics instead of a deep sub).
- **Risk:** the agent cannot hear. Composites need ear approval per tier. Pitching down smears transients, so keep the transient unpitched.
- **Effort:** a Python script that calls ffmpeg (`asetrate`/`aresample` for pitch, `adelay`, `afade`, `highpass`/`lowpass`, `amix`, `loudnorm`/`ebur128` for measurement). About 200 lines, no new runtime code.

### Method 3 — Runtime stem layering with random combination

- **How it works:** ship stems (transient, body, tail) separately. On each hit pick 1 of N per stem, apply ±1–2 semitones on the body only, and set start offsets and gains from the tier.
- **Reason:** more variation from fewer files. Tail length can scale with impulse.
- **Risk:** 3 voices per hit. With an 8-voice limit, several hits at once will cut each other off. Phase and level of stems can combine badly.
- **Effort:** medium (about 150 lines). Do it after Method 2 proves the sound.

### Method 4 — Paid vehicle pack (ask the developer first)

- **heyheythere "Vehicle SFX"** (itch.io): 506 sounds, including 47 crashes ("into a wall, into another car and side on, heavy trucks, a rollover … metal scraping … debris … jumps landing"). The page lists price tiers of $2.99 and $7.99 at different times, and a free 36-sound sample. License text: "Use in unlimited commercial and non-commercial games … No attribution required. Don't resell or redistribute the sounds themselves." The page claims sounds "keep their weight on a phone or laptop." It has 1 rating (1.0/5). The earlier research flagged it as AI-assisted.
- **Reason:** fast test of truck-scale crashes with no design work.
- **Risk:** "redistribute" is not defined for raw Ogg files served by a web game. Ask the author in writing. AI-generated sound quality is variable.

### Method 5 — Procedural / modal synthesis (supporting layer only)

- **How it works:** a sum of 10–30 exponentially damped sinusoids at inharmonic frequencies (plate-like spacing, 80 Hz–3 kHz, decay 0.1–1.5 s, lower modes decay slower), excited by a 2–5 ms noise burst; plus bandpass noise bursts for crunch.
- **Reason:** unlimited variation, tiny download, and it can be driven by impulse.
- **Risk:** [Inference] alone, it tends to sound like a gong or bell, not crushed steel, because real crashes have nonlinear buckling and many separate micro-impacts. Use it for the low thump and a dense "ring bed" under recorded layers. No open-source modal library with a verified license was confirmed in this research. [Unverified]
- **Effort:** a small AudioWorklet or offline render. Medium.

**Order:** Method 1 → Method 2 → (if the developer likes it) Method 3 for variety → Method 5 for sub/ring layer. Method 4 runs in parallel only if the developer approves the cost and the vendor confirms web use.

## Recommended Web Audio Signal Chain (starting points, tune by ear)

```
engineSources → engineBus(Gain 0.5) → engineCarve(2× peaking BiquadFilter) → engineDuck(Gain 1.0) ─┐
crashVoice: src → voiceGain → (optional lowpass for distance) → panner ─→ sfxBus(Gain 0.7) ──────────┤
driveSounds → driveBus(Gain 0.5) → driveDuck(Gain 1.0) ────────────────────────────────────────────────┤
reverbSend(Gain 0.1–0.2) → Convolver (short arena IR, 0.8–1.2 s) → sfxBus                           │
                                                          master(Gain 0.8) ←──────────────────────────┘
                                                          → masterLimiter(DynamicsCompressor)
                                                          → limiterTrim(Gain ≈ 0.82)
                                                          → analyser (dev only) → destination
```

| Parameter                                       | Start value                                                                                                           | Why                                                                             |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| AudioContext                                    | 1 shared, created on first user gesture                                                                               | iOS prefers one context; only one bus graph allows ducking                      |
| Engine compressor                               | remove                                                                                                                | Its makeup gain (~+9 dB) keeps the engine loud and dense                        |
| Crash bus compressor and tanh                   | remove                                                                                                                | Finding 1; test E                                                               |
| Master limiter                                  | threshold −3 dB, knee 0, ratio 20, attack 0.001 s, release 0.1 s                                                      | Safety only. It should touch only the biggest peaks                             |
| Limiter trim                                    | ≈ −1.7 dB (gain 0.82)                                                                                                 | Cancels the spec's auto makeup: (2.85 dB × 0.6) ≈ 1.7 dB [Inference, hard knee] |
| Headroom                                        | normal play peaks ≤ −6 dBFS before the limiter                                                                        | Leave room for huge hits                                                        |
| Engine duck (heavy)                             | −6 dB, attack 8 ms, hold 100 ms, release 400 ms                                                                       | Test D showed ducking helps                                                     |
| Engine duck (huge)                              | −10 to −14 dB, attack 5 ms, hold 150 ms, release 700 ms                                                               | Rare huge hits must stand out                                                   |
| Engine carve (instead of duck for light/medium) | peaking 150 Hz and 350 Hz, Q 1.0, gain 0 → −6 dB for 250 ms                                                           | Keeps engine rpm audible, clears the body band                                  |
| Ducking method                                  | `gain.cancelScheduledValues(t)`, `setTargetAtTime(target, t, attack/3)`, then `setTargetAtTime(1, t+hold, release/3)` | No AudioWorklet needed. Take the deepest active duck when hits overlap          |
| Low-thump saturation                            | WaveShaper tanh curve, `oversample = '4x'`                                                                            | Spec: "2x" or "4x" "can improve the quality … by avoiding some aliasing"        |
| Distance gain                                   | inverse distance: refDistance 6 m, rolloff 1, floor −12 dB (0.25)                                                     | Replaces linear-to-0.15                                                         |
| Distance filter                                 | lowpass 12 kHz at ≤ 10 m → 3 kHz at ≥ 40 m                                                                            | Far hits sound far, not just quiet                                              |
| Impulse → tier                                  | light < 8000, medium 8000–20000, heavy 20000–40000, huge > 40000 or crush                                             | Huge ≈ top 10%                                                                  |
| Impulse → gain inside tier                      | dB = −6 + 6 × clamp(log(i/i_min)/log(i_max/i_min))                                                                    | Log mapping; tiers carry most of the contrast                                   |
| Voice limit                                     | 8 total; max 2 huge, 3 heavy; steal the quietest (gain × distance) voice                                              | HDR rule: play the right sounds                                                 |
| Far bot hits                                    | > 30 m and not huge: play a "distant" variant, no duck, no shake                                                      | Saves voices for near hits                                                      |

## Sources to Ship

All dates checked: 22 Dec 2026 unless noted.

| Name                                                                              | Link                                                                                | License                                                                                    | Web build allowed?                                                                                                                                                                                                                                                               | Price          | Good for                                                      | Risk                                                     |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------------------------------------------------------------- | -------------------------------------------------------- |
| Sonniss #GameAudioGDC bundles (license v2.0, eff. 27 Aug 2026)                    | sonniss.com/gameaudiogdc, gdc.sonniss.com, license: sonniss.com/gdc-bundle-license/ | Royalty-free, "without attribution"; no AI training                                        | Likely yes [Inference]. Rights (c) allow performance "synchronized within the Licensee's project"; restriction (c) bans supplying them "as sound effects". Serving Ogg inside the game supplies the project, but the files are extractable. Ask Sonniss in writing for certainty | Free           | All layers                                                    | Medium: web extraction not addressed in the text         |
| GDC 2015: Coll Anderson – "Car Destruction" (junkyard)                            | via GDC Bundle Finder (yansixing.github.io/gdc-bundle-finder)                       | Sonniss GDC                                                                                | as above                                                                                                                                                                                                                                                                         | Free           | Body, crunch: "Car Impacts and Scrapes", "Metal Impact Smash" | Zip part not verified                                    |
| GDC 2015: Original Sounds – "Docks"                                               | as above                                                                            | Sonniss GDC                                                                                | as above                                                                                                                                                                                                                                                                         | Free           | Container impacts with reverb (huge tier body)                | Reverb baked in                                          |
| GDC 2015: Secret Source – "003 Jaws Of Life"                                      | as above                                                                            | Sonniss GDC                                                                                | as above                                                                                                                                                                                                                                                                         | Free           | Metal destruction, tear/crunch                                | Multichannel files need a downmix                        |
| GDC 2015: Mechanical Wave – "Undoing-Computer"; Coll Anderson – "Metal Plate"     | as above                                                                            | Sonniss GDC                                                                                | as above                                                                                                                                                                                                                                                                         | Free           | Scrap debris tail; plate transient                            | Light-weight metal                                       |
| GDC 2020/2026: Pole Position – "Car Destruction" (sold separately with 703 files) | sonniss.com/product/car-destruction-pole-position                                   | Sonniss GDC (if in bundle)                                                                 | as above                                                                                                                                                                                                                                                                         | Free in bundle | Chassis drops, crane impacts                                  | [Unverified] bundle inclusion; mirror and a user PR only |
| GDC 2026: Mechanical Wave – "Torturing Metal"                                     | gdc.sonniss.com                                                                     | Sonniss GDC                                                                                | as above                                                                                                                                                                                                                                                                         | Free           | Metal stress, creaks for huge tail                            | [Unverified] inclusion (user PR claim)                   |
| Kenney Impact Sounds                                                              | kenney.nl/assets/impact-sounds                                                      | CC0                                                                                        | Yes                                                                                                                                                                                                                                                                              | Free           | Transient layer only (impactPlate_heavy, impactMetal_heavy)   | Files < 0.4 s; alone they sound like a pipe              |
| Freesound 569411 "Metal Impact Container 1 7" (Sheyvan)                           | freesound.org/people/Sheyvan/sounds/569411/                                         | CC0                                                                                        | Yes                                                                                                                                                                                                                                                                              | Free           | Body of heavy/huge tier, pitched down                         | 1.0 s mono; check the author's series for variants       |
| Freesound 587443 "Scrap metal dropping / crashing" (SamsterBirdies)               | freesound.org/people/SamsterBirdies/sounds/587443/                                  | CC0                                                                                        | Yes                                                                                                                                                                                                                                                                              | Free           | Crunch and debris, 6 variants in 17.7 s                       | Small pieces; layer, do not use alone                    |
| Freesound 321482 "Metal Hit 2" (dslrguide)                                        | freesound.org/people/dslrguide/sounds/321482/                                       | CC0                                                                                        | Yes                                                                                                                                                                                                                                                                              | Free           | Medium-tier body (axe on wheelbarrow)                         | 1.55 s                                                   |
| Freesound 351312 "Sledgehammer Hitting Spike" (petebuchwald)                      | freesound.org/people/petebuchwald/sounds/351312/                                    | CC0                                                                                        | Yes                                                                                                                                                                                                                                                                              | Free           | Transient / crack                                             | Duration not verified                                    |
| Freesound 445775 "Metal thud" (DDT197, dumpster)                                  | freesound.org/people/DDT197/sounds/445775/                                          | CC0 (shown in search result; page load failed once)                                        | Yes                                                                                                                                                                                                                                                                              | Free           | Already tried; reuse as a body layer only, pitched down       | Developer did not like it alone                          |
| heyheythere "Vehicle SFX"                                                         | heyheythere.itch.io/vehicle-sfx                                                     | Custom: no attribution; "Don't resell or redistribute the sounds themselves"               | Unclear: ask the author                                                                                                                                                                                                                                                          | $2.99–7.99     | Fast test of truck crashes and landings                       | AI-assisted; 1 rating; web term undefined                |
| BOOM Library packs                                                                | boomlibrary.com                                                                     | EULA: allows video games; "forbids any re-distribution method of the CONTENT" (older EULA) | Unclear: ask for written OK                                                                                                                                                                                                                                                      | Paid           | High-end vehicle and metal                                    | Same extraction issue as Fab/Unity flags                 |
| A Sound Effect "Road Rage"                                                        | asoundeffect.com/sound-library/road-rage/                                           | Not verified                                                                               | Not verified                                                                                                                                                                                                                                                                     | Paid           | Isolated impact, resonance, debris, settling layers           | License not read                                         |

Not recommended: Freesound 319645 (dumpster, CC BY, not CC0); Pixabay (license unclear per earlier research); Epic Stock Media, GameDev Market, Fab and Unity Asset Store (extraction clauses per earlier research).

## Listening Page Specification (dev only)

- **Route:** `/dev/crash-lab`, excluded from production build. It uses the real engine bus and the real crash chain.
- **Engine bed:** play the real engine loop set at a chosen rpm (idle, 3000, redline), at match volume, with drive sounds on.
- **Triggers:** buttons and hotkeys for each tier × candidate, at 3 distances (5 m, 15 m, 35 m). There is a "match rhythm" mode that fires a random hit every 0.8–2.0 s with the real impulse distribution (median 14000, p90 40000).
- **Blind A/B/X:** candidates get random labels. Loudness-match all candidates to the same momentary LUFS first (measured offline). The developer picks "heavier" and "more real" and writes a 1-line note. Results are saved as JSON.
- **One-variable toggles:** compressor on/off, duck on/off, duck depth, carve on/off, distance curve old/new, tail on/off, low-thump on/off. Only one toggle can differ between A and B.
- **Meters:** peak (AnalyserNode), gain reduction (`compressor.reduction`), active voices, and the last hit's tier, distance and gain.
- **Device note:** the page asks "headphones / laptop / speakers / phone" and saves it with each rating.

## Measurement Plan and Target Numbers

- **Tool 1 (offline, container):** render engine-only and engine+crash 4 s WAVs with an OfflineAudioContext export or ffmpeg mixing. Run `ffmpeg -i x.wav -af ebur128=peak=true -f null -` for momentary (400 ms), short-term (3 s) and true peak. Run `bandpass` + `astats` for band RMS (60–200, 200–500, 500–2000, 2000–8000 Hz).
- **Tool 2 (Python without numpy):** read WAV with the `wave` module. Compute RMS per 50 ms window and decay time to −20 dB. Pure Python is slow, but fine for 4 s files.

| Metric                                    | Target [Inference: starting points, tune by ear]                      |
| ----------------------------------------- | --------------------------------------------------------------------- |
| Engine bed (alone, match rpm)             | short-term about −20 to −18 LUFS at the master                        |
| Huge hit, near, max momentary loudness    | +10 to +12 LU above the engine bed                                    |
| Heavy hit, near                           | +6 to +8 LU above the engine bed                                      |
| Medium hit, near                          | +3 to +5 LU                                                           |
| Light hit, near                           | 0 to +2 LU                                                            |
| Far hit (35 m)                            | −6 to −10 LU below the same tier near                                 |
| True peak at destination                  | ≤ −1 dBTP; limiter gain reduction ≤ 3 dB on huge hits, 0 dB on medium |
| Band 500 Hz–4 kHz, first 300 ms           | crash ≥ engine + 10 dB                                                |
| Band 80–300 Hz, first 200 ms (after duck) | crash ≥ engine + 3 dB                                                 |
| Body decay to −20 dB                      | heavy ≥ 250 ms, huge ≥ 500 ms                                         |
| Total length                              | light 0.3 s, medium 0.6 s, heavy 1.0 s, huge 2.0 s                    |
| Huge vs medium contrast                   | ≥ 6 LU louder plus ≥ 2× longer                                        |

## Step-by-Step Plan for the Coding Agent

1. **Instrument (no sound change).** Log every crash: type, impulse, distance, tier, final gain, and whether it was near the player. Add the dev hotkey "near huge hit". Run 1 match. Report the % of hits > 30 m. _Decision point: the developer confirms which hits they judged._
2. **Ask the questions below** (device, budget, references) before step 3.
3. **Single AudioContext + buses** (Method 1). Crash compressor bypassed, engine compressor kept for now. Master limiter + trim. _Ask first: touches 2–3 files, maybe > 300 lines._
4. **A/B: crash compressor on vs off,** near huge hit, current files. One variable. _Developer decision._
5. **A/B: engine compressor on vs off,** with the engine bus gain re-matched to the same short-term LUFS. _Developer decision._
6. **A/B: engine duck off vs heavy-duck values.** Then carve vs full duck. _Developer decision._
7. **Distance curve A/B** (old linear vs new inverse-distance + lowpass), in match rhythm mode. _Developer decision._
8. **Build the listening page** (spec above). Then all further tests run there.
9. **Download sources.** Sonniss GDC 2015 parts containing Coll Anderson "Car Destruction", "Docks" and "Jaws Of Life", plus the CC0 Freesound files. Write a license record for each file (source URL, license version, download date).
10. **Render 1 huge-tier composite** (Method 2 recipe) in 3 variants that differ in one layer only (body source). Loudness-match them. Blind A/B. _Developer decision._
11. **Freeze the body choice; vary the next layer** (tail length 1.0 vs 2.0 s), then low-thump on/off, then crunch source. One layer per round.
12. **Render the other tiers** from the approved recipe. 4–6 variants each. Measure against the targets.
13. **Add game feel, one item per build:** hit-stop 40 ms (heavy) / 80 ms (huge, near only); camera shake starting on the same frame as the audio, decaying over 200–350 ms, scaled by tier; on huge near hits, an optional sfx-bus lowpass sweep to 1.5 kHz for 300 ms plus a quiet 3–4 kHz ring for 1.5 s. _Developer decision per item; this touches more than audio, so ask first._
14. **Voice priority and far-hit variants.** Check in match rhythm mode with 6 trucks.
15. **Optional:** Method 3 stems or Method 5 ring bed, only if the developer wants more variation.

## Reference Games and What to Listen For

- **Burnout 3 / Burnout Paradise crash replays:** a long impact plus several seconds of mangling; the music and engine drop away; intensity-scaled tails.
- **Wreckfest (demolition derby events):** dense metal, many micro-impacts, low-mid "wronk", how far crashes sound duller.
- **BeamNG.drive (stock vs crash-sound mods):** what "plastic" vs "metal" sounds like; repetition.
- **Listen for:** how long the hit lasts, which band carries the weight on a laptop, how much the engine dips, and how often a truly huge hit happens.
- [Unverified] Monster Jam and Twisted Metal titles are useful to compare, but no design source for them was found.

## Caveats

- No primary source for Wreckfest, FlatOut, Forza, Motorstorm, Twisted Metal, Rocket League or monster truck crash design was found. Craft guidance here rests on the Burnout interview, DICE/Wwise HDR material, library descriptions and physics reasoning.
- The compressor math is computed from the spec formula with a hard knee. The real value with your knee setting will differ by a few dB. Measure `reduction` to confirm.
- LUFS targets are starting points, not industry standards. Game loudness standards cover long-term averages, not per-event contrast: Sony ASWG-R001 v1.10 (Aug 2013) recommends "-24 (±2) LKFS" for home platforms and "-18 (±2) LKFS" for portable platforms, with true peak no higher than −1 dBTP. For a laptop or phone web game, the −18 portable figure may fit better.
- Hit-stop values come from secondary guides. A vehicle game with physics needs care: freezing Rapier may affect the sim. Freezing only the render or camera may be safer. [Inference]
- Sonniss bundle-year inclusion for Pole Position and Torturing Metal is unverified. 2015 libraries are confirmed from the official tracklist. Exact zip parts are not verified.
- The web-build status of the Sonniss, heyheythere and BOOM licenses depends on how "supplying/redistributing sound effects" applies to files a browser can download. Get written confirmation before shipping paid or custom-licensed files.

## Open Questions for the Developer

1. Which device do you judge on: laptop speakers, headphones, desktop speakers or phone?
2. Were the hits you judged near you (your truck involved) or far bot hits?
3. Can you name 1–2 reference crashes (game or video, with timestamps) that sound "right"?
4. Budget for a paid pack: yes/no, and the limit? Do you accept AI-assisted packs?
5. Can I change the engine chain (remove its compressor and re-balance its level)?
6. Do you allow hit-stop and camera shake changes, and do you want an option to turn shake off?
7. May I add a dev-only route and a crash log (no sim changes)?
