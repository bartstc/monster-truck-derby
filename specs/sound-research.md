# Monster Truck Derby — Engine Sound Sources and Technique (Phase 7)

The best legal option is a cheap paid itch.io pack with V8 and truck RPM loops and a no-attribution license. Test its free sample first, because its engines may be synthesized.

## TL;DR

- **Pick:** heyheythere "Vehicle SFX" on itch.io ($7.99, on sale for $6.79). It has V8, supercharged V8 and diesel truck engines, each with 5 RPM loops plus an off-throttle loop. No attribution is needed.
- **Risk:** the page discloses AI-assisted sounds, so test the free sample first. If it sounds thin, render your own loops with engine-sim (MIT), or edit Sonniss GDC files (no attribution, games allowed).
- **Technique:** crossfade 4–6 loops per load state, recorded about every 500–1,000 RPM, and keep the synth as a sub-bass layer. Ship Ogg Vorbis with a fallback, never MP3 for loops.

## 1. Recommendation

- Buy heyheythere "Vehicle SFX" (https://heyheythere.itch.io/vehicle-sfx), after testing the free 16 MB sample.
- Reason: it has V8 muscle, supercharged V8 and diesel truck engines, with 5 RPM loops plus off-throttle, in WAV and OGG.
- License: "No attribution required. Don't resell or redistribute the sounds themselves." Shipping inside a game is allowed.
- Keep your synth as a low layer for weight. If the sample sounds synthetic, render loops from engine-sim (MIT).

## 2. Comparison table

Date checked for every row: **2026-12-21**.

| Name                                                         | Link                                                                                                        | License and version                                        | Ship in web build?                                                                          | Loops                                            | RPM range                                                                         | Loop quality (opinion)                                                                                                      | Price                                                                                                                           | Risk                                                              |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| heyheythere Vehicle SFX                                      | https://heyheythere.itch.io/vehicle-sfx                                                                     | Custom itch license; pack v1.5.0, page updated 07 Dec 2026 | Yes: the license lists "games, apps"; it bans only redistributing "the sounds themselves"   | 5 speeds + 1 off-throttle per engine, 12 engines | Idle to redline; exact RPMs are in engines.json (NOT VERIFIED, I did not open it) | Unknown. It claims seamless loops that wrap on whole firings. The page marks sounds "AI Assisted" and has 1 rating (1.0/5). | $7.99 ($6.79 sale)                                                                                                              | Medium: may sound synthetic                                       |
| Sonniss #GameAudioGDC bundle                                 | https://sonniss.com/gdc-bundle-license/                                                                     | GDC Bundle License v2.0, effective 27 Aug 2026             | Yes, likely: "finished projects … may be shared, published and sold"                        | NOT VERIFIED: I found no list of engine loops    | NOT VERIFIED                                                                      | Pro recordings, but probably drive-bys and one-shots, not RPM loops. You must cut the loops yourself.                       | Free                                                                                                                            | Low license risk, high editing effort                             |
| engine-sim (AngeTheGreat)                                    | https://github.com/ange-yaghi/engine-sim                                                                    | MIT, "Copyright 2022 AngeTheGreat"                         | Yes: we render and own the loops                                                            | As many as we render                             | Any RPM we choose                                                                 | Physical simulation of combustion and exhaust. Can render a big V8 at exact RPM, on and off load.                           | Free                                                                                                                            | Medium: capture work; MIT covers code, output rights NOT VERIFIED |
| OGA "racing car engine sound loops" (domasx2)                | https://opengameart.org/content/racing-car-engine-sound-loops                                               | CC0 (version not shown in snippet)                         | Yes                                                                                         | 6                                                | One recording, "difference between the files is pitch only"                       | Poor for a monster truck. It is a small car, looped "semi-smoothly".                                                        | Free                                                                                                                            | Low; a page comment questions how it was relicensed               |
| Freesound (CC0 filter): "v8 engine rev.wav" by overmedium    | https://freesound.org/people/overmedium/sounds/651534/                                                      | CC0 1.0                                                    | Yes                                                                                         | 0 (8.53 s rev and idle)                          | Idle and blips                                                                    | Raw material only. Binaural, throaty V8.                                                                                    | Free                                                                                                                            | Needs heavy editing                                               |
| Freesound (CC0 filter): "Truck Engine Idle Loops" by qubodup | https://freesound.org/people/qubodup/sounds/187564/                                                         | CC0 (page text: "cc0/public domain")                       | Yes                                                                                         | Idle loops only                                  | Idle                                                                              | Diesel construction vehicle. Useful as an idle or rumble layer.                                                             | Free                                                                                                                            | Low                                                               |
| Kenney audio packs                                           | https://kenney.nl/assets/impact-sounds                                                                      | Creative Commons CC0                                       | Yes                                                                                         | 0: no engine pack found                          | n/a                                                                               | Good for impacts and UI, not engines                                                                                        | Free                                                                                                                            | None                                                              |
| Pixabay sound effects                                        | https://pixabay.com/service/license-summary/                                                                | Pixabay Content License (no version number on page)        | Unclear: bans standalone distribution "in substantially the same form"                      | NOT VERIFIED                                     | NOT VERIFIED                                                                      | NOT VERIFIED: no RPM loop set found                                                                                         | Free                                                                                                                            | Medium: plain files in a web build may count as "standalone"      |
| ElevenLabs Sound Effects                                     | https://elevenlabs.io/sound-effects                                                                         | ElevenLabs Terms (version NOT VERIFIED)                    | Yes on paid plans; Free plan is non-commercial                                              | Generated one by one                             | Hard to match RPMs                                                                | NOT VERIFIED; I did not generate samples                                                                                    | $6/month Starter, or $5/month billed yearly (Aliteq, citing elevenlabs.io/pricing, Dec 2026); ~200 credits per sound (Stork.ai) | Medium: RPM-matched sets are hard to make                         |
| Unity Asset Store: SuperRev V8 Muscle (DigiForce)            | https://assetstore.unity.com/packages/audio/sound-fx/transportation/superrev-v8-muscle-engine-sounds-422660 | Standard Unity Asset Store EULA, last updated 4 Dec 2024   | Unclear: FAQ bans products "designed to allow your end users to extract" assets             | About 6 RPM bands × 20 profiles                  | Idle to limiter                                                                   | No ratings; the page has a "Created with AI" section                                                                        | $9.99                                                                                                                           | Medium                                                            |
| Fab: Skril Studio "Muscle Car Sounds"                        | https://www.fab.com/listings/517734dd-052e-4542-942a-a5185e9e0b85                                           | Fab Standard License                                       | Unclear: clause "restrict end users from extracting" (forum quote, NOT VERIFIED on fab.com) | NOT VERIFIED                                     | NOT VERIFIED                                                                      | Six V8 engines, "seamlessly looping"                                                                                        | $59.99                                                                                                                          | High for web                                                      |
| Fab: Magic Sound Effects "Truck Engines"                     | https://www.fab.com/listings/819d2580-0b56-4ef1-adf6-22839363f50a                                           | Fab Standard License                                       | Unclear (same clause)                                                                       | 30 (5 per truck)                                 | Idle to "very high rpm"                                                           | Realistic style; not tested                                                                                                 | $14.99                                                                                                                          | High for web                                                      |
| itch: Magic Sound Effects "Car Engines Vol. 2"               | https://magicsoundeffects.itch.io/car-engines-vol-2                                                         | Custom: "personal use and one commercial project"          | Yes, for one project                                                                        | 80 at five speeds                                | Idle to very high                                                                 | Includes off-road and pickup sounds                                                                                         | $30 minimum                                                                                                                     | One-project limit                                                 |
| GameDev Market (any audio)                                   | https://www.gamedevmarket.net/asset/building-game-sounds                                                    | GDM Pro Licence (no version shown)                         | Unclear or no: bans letting users "extract the asset"                                       | Varies                                           | Varies                                                                            | n/a                                                                                                                         | Varies                                                                                                                          | High for web                                                      |
| Epic Stock Media                                             | https://epicstockmedia.com/licensing-agreement/                                                             | EULA updated 18 Feb 2026                                   | No: "Make raw sound effects files available to a third party in any way" is banned          | n/a                                              | n/a                                                                               | n/a                                                                                                                         | Varies                                                                                                                          | Rejected                                                          |

Note: I did not check every row myself. Some Fab, Unity and Epic Stock Media rows come from one research pass, and some of those quotes came from search snippets only.

## 3. Top 3 candidates

### A. heyheythere "Vehicle SFX" (recommended)

**Steps**

1. Open https://heyheythere.itch.io/vehicle-sfx.
2. Download "Free Sample" (16 MB, v1.1.0) and play the V8 loops in a test page.
3. If it is good, click "Buy Now" and pay at least $6.79.
4. Download `vehicle-sfx-assets.zip` (259 MB, v1.5.0). Use the `_loop` OGG files for the V8 muscle, supercharged V8 or diesel truck.
5. Read `engines.json` to get the RPM of each loop.

**License text that matters**

> "Use in unlimited commercial and non-commercial games, apps, videos and streams. No attribution required. Don't resell or redistribute the sounds themselves."

**Asset list entry**

| Field         | Value                                                       |
| ------------- | ----------------------------------------------------------- |
| Source URL    | https://heyheythere.itch.io/vehicle-sfx                     |
| Author        | heyheythere                                                 |
| License       | heyheythere itch.io pack license (text above), pack v1.5.0  |
| Download date | (fill in on download)                                       |
| Modified      | Yes or no; for example "trimmed, converted to Ogg q5, mono" |

### B. Sonniss #GameAudioGDC bundle

**Steps**

1. Read https://sonniss.com/gdc-bundle-license/ and save a PDF of it on the download day.
2. Download the bundles from Sonniss's official GDC page or an official Sonniss torrent only.
3. Search the files for "V8", "Truck", "Muscle", "Monster" and "Supercharger".
4. Cut steady-RPM sections into equal-length loops in an audio editor.

**License text that matters (v2.0)**

> "Licensee may use and modify the licensed sound effects for personal and commercial projects without attribution to the original creator."
> "This does not restrict the Licensee's finished projects, which may be shared, published and sold in the normal way."
> "Licensee may not distribute, publish, sub-license or otherwise supply the sound effects as sound effects to any other person."

**Web build verdict:** Yes, likely. A playable game is a "finished project". Don't publish a separate sound folder or a sound download page. There is also a "NO AI TRAINING" clause.

**Asset list entry**

| Field         | Value                                                     |
| ------------- | --------------------------------------------------------- |
| Source URL    | Sonniss GDC bundle page + file name + year of the bundle  |
| Author        | The original library vendor named in the file or folder   |
| License       | #GameAudioGDC Bundle License v2.0 (effective 27 Aug 2026) |
| Download date | (fill in; the version on that day applies)                |
| Modified      | Yes: "cut to loop, pitch-matched, converted"              |

### C. engine-sim (render our own loops)

**Steps**

1. Get engine-sim from https://github.com/ange-yaghi/engine-sim (MIT).
2. Choose or write a big-block V8 engine script.
3. Hold each target RPM on the dyno, on load and off load, and record the output.
4. Cut each loop to a whole number of engine cycles, all the same length.
5. Community tools claim to automate this, for example "engine-sim-unity-audio" (MIT, "seamless RPM/load WAV loops"). NOT VERIFIED: I did not test them.

**License text that matters (MIT)**

> "Permission is hereby granted, free of charge, to any person obtaining a copy of this software … to deal in the Software without restriction …"

**Note:** MIT governs the code. We ship only our rendered audio. Whether rendered output carries any copyright is NOT VERIFIED, but MIT puts no limits on it.

**Asset list entry**

| Field         | Value                                           |
| ------------- | ----------------------------------------------- |
| Source URL    | https://github.com/ange-yaghi/engine-sim (tool) |
| Author        | Our team (rendered output); tool by Ange Yaghi  |
| License       | Our own asset; tool under MIT                   |
| Download date | (tool download date + commit hash)              |
| Modified      | Yes: "rendered at X RPM, looped, converted"     |

## 4. Technique

### Q1. How do games change RPM with loops?

| Method                                       | How it works                                                                                             | Fit for this game                                                              |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Crossfade and crosspitch loops               | Play the two loops nearest the current RPM. Equal-power crossfade, and pitch each one by RPM / loop RPM. | **Best.** Simple, cheap, and works with Web Audio.                             |
| One acceleration recording + loop at the end | Play a ramp, then hold a high-RPM loop                                                                   | Poor. A derby truck changes RPM all the time, and a ramp can't follow it.      |
| Granular synthesis                           | Short grains taken from ~10 s acceleration and deceleration ramps                                        | The most realistic, but needs a granular engine. I found no ready browser one. |
| Hybrid                                       | Recorded loops plus a synth layer (sub-bass, blower whine, limiter cuts)                                 | **Recommended.** It keeps your existing synth.                                 |

Sources:

- Designing Sound: "2 main methods … crossfaded loops and granular synthesis" (https://designingsound.org/2014/08/11/vehicle-engine-design-project-cars-forza-motorsport-5-and-rev/).
- A thesis found the granular model "most realistic" in a blind test (https://www.diva-portal.org/smash/get/diva2:1557027/FULLTEXT01.pdf).
- BOOM Library: granular needs ramps "around 10 seconds long" (https://www.boomlibrary.com/blog/the-car-engine-sound-primer-mike-caviezel/).

### Q2. How many loops, and what pitch range?

- **4–6 loops per load state.** Example: 1000, 2500, 4000 and 5500 RPM, each 3–8 s long (https://store.algosyntax.com/tutorials/unreal-engine/rpm-based-engine-sound-metasounds-ue5/).
- **Tighter spacing in AAA work.** Mike Caviezel uses "250 RPM crossfade lengths for each of my 500 RPM loops" (BOOM link above).
- **Six loops at 900, 1350, 2000, 2900, 4100 and 5600 RPM**, with no loop pitched more than about 20% (https://github.com/BroderickHigby/fog-city/pull/136).
- **Commercial packs use five steps:** idle, low, mid, high, very high or redline (heyheythere; Magic Sound Effects).
- **Our proposal for a big V8:** 6 loops at about 800, 1500, 2500, 3500, 4500 and 5500 RPM. Have on-load and off-load versions. Keep the pitch within ±20%.
- Gain formula: `w = clamp(1 − |rpm − loopRpm| / spacing, 0, 1)`, then gain = √w (equal power).
- Rev limiter: dip the RPM you send to audio by a few hundred, 15–25 times a second. Mute for about 70 ms on an upshift (https://store.algosyntax.com/blog/why-your-racing-game-engine-sound-feels-fake).
- Phasing: two loops can sound "phasey" in the crossfade. Normalize the levels and keep the crossfade zones narrow.

### Q3. Loops with no click in the browser

- Decode once with `decodeAudioData`. Play with `AudioBufferSourceNode`, `loop = true`. This repeats sample-accurately; an `<audio>` element can leave a gap (https://dev.to/ricco020/brown-noise-in-6-lines-of-numpy-and-a-gapless-loop-with-web-audio-3oi8).
- Set `loopStart` and `loopEnd` in **seconds**. Decoding resamples to the context rate, so sample indexes from the file can shift.
- **MP3:** the format has no standard way to store encoder delay and padding (https://en.wikipedia.org/wiki/Gapless_playback).
  - A LAME MP3 has 1,105 samples of delay (576 encoder + 529 decoder) (https://selfdevkit.com/blog/mp3-to-ogg/).
  - The delay also varies by encoder: ffmpeg AAC adds 1024 frames and Apple's encoder 2112 (https://github.com/WebAudio/web-audio-api/discussions/2505).
- **Ogg Vorbis:** the start and end are precisely defined, so the decoder trims the padding (Wikipedia, link above). Use it as the main format.
- **Safari:** it supports Ogg Vorbis and Opus only from Safari 18.4 / iOS 18.4 (https://joellof.com/blog/web-audio-codec-matrix/). Older Safari needs a WAV fallback, or AAC with explicit `loopStart`/`loopEnd`.
- **WAV:** always gapless, but large. Use it as the fallback.
- Make each loop a whole number of engine cycles and crossfade its tail into its head. For a 4-stroke V8, firing frequency = RPM / 60 × 4. At 1000 RPM that is about 66.7 Hz (https://github.com/rawcommit-dev/engine-sound-synth).

### Q4. File-size budget for 5 loops

Assumption: mono, 44.1 kHz, 4 s per loop, all the same length.

| Format                                                                             | Per loop | 5 loops | 10 loops (on and off load) |
| ---------------------------------------------------------------------------------- | -------- | ------- | -------------------------- |
| WAV 16-bit                                                                         | 352.8 KB | 1.76 MB | 3.5 MB                     |
| Ogg Vorbis q5 mono (~96 kbps nominal, VBR; libvorbis table in LecternAudio PR #79) | ~48 KB   | ~240 KB | ~480 KB                    |
| Decoded in RAM (32-bit float)                                                      | 705.6 KB | 3.5 MB  | 7.1 MB                     |

- Decoded memory = sample rate × 4 bytes × channels × seconds (https://dev.to/geek_web_c0a33e006f8fe76a/how-much-memory-does-decoded-audio-use-why-long-files-crash-browser-audio-tools-41jn).
- AudioBuffers are meant for short clips, "typically less than 45 s" (https://developer.mozilla.org/en/docs/Web/API/AudioBuffer).
- Verdict: under 500 KB of downloads for the whole engine set is a good budget. Use mono for engines and pan them in 3D.

### Q5. Browser problems

| Problem                                                                                                                                        | Browsers                                                | What to do                                    |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | --------------------------------------------- |
| Autoplay policy: the AudioContext starts "suspended"                                                                                           | Chrome 66+ (Web Audio from 70), Safari 11+, Firefox 66+ | Call `ctx.resume()` in a click or key handler |
| iOS: resume must run synchronously inside the gesture                                                                                          | Safari iOS                                              | No `await` or `setTimeout` before `resume()`  |
| iOS can suspend the context again when the tab returns from background                                                                         | Safari iOS                                              | Resume on `visibilitychange`                  |
| The context sample rate follows the device (44.1 or 48 kHz)                                                                                    | All                                                     | Use seconds, not samples; decoding resamples  |
| Ogg not supported before Safari 18.4; WebM Opus decode differs between Safari versions                                                         | Safari                                                  | Detect support and keep a fallback file       |
| Memory: decoded audio is 32-bit float                                                                                                          | All                                                     | Keep loops short and mono; decode them once   |
| WebKit capped AudioContexts at about 4 (spec editor Chris Rogers, W3C Audio WG minutes, 2012). Recent developer posts say iOS still caps at 4. | Safari                                                  | Use one AudioContext                          |

Sources:

- Autoplay versions: https://www.testmuai.com/learning-hub/web-audio-api-browser-support/
- iOS gesture rules: https://js2devlog.com/en/devlog/ios-safari-audio-unlock
- WebM Opus bugs: https://bugs.webkit.org/show_bug.cgi?id=226922
- Device sample rate: https://www.w3.org/TR/webaudio-1.1/
- AudioContext limit: https://widget-chat.com/blog/flutter-web-voice-assistant-no-sound-safari-audiocontext/

## 5. Other sounds

| Sound                                 | Best source                                                             | License                       | Note                                                              |
| ------------------------------------- | ----------------------------------------------------------------------- | ----------------------------- | ----------------------------------------------------------------- |
| Tire squeal on dirt or a hard floor   | heyheythere Vehicle SFX (squeal, drift loops, skids on gravel and dirt) | Same as A, no attribution     | Comes with the recommended pack                                   |
| Nitro, gas rush and roar              | heyheythere Vehicle SFX ("nitro boosts", "boosts and nitro")            | Same as A                     | OGA "Racing Speed Boost Sound": license NOT VERIFIED              |
| Crowd and arena                       | heyheythere ("a race track" ambience loop)                              | Same as A                     | No monster-truck crowd verified anywhere                          |
| Announcer (AI voice, separate option) | ElevenLabs TTS on a paid plan                                           | Paid plan = commercial use    | Free plan: non-commercial, and needs "elevenlabs.io" in the title |
| Metal crash, glass, debris            | Kenney "Impact Sounds" (130 files) + heyheythere crashes                | CC0 / as A                    | https://kenney.nl/assets/impact-sounds                            |
| Menu and battle music loops           | Kenney "Music Jingles" (85, CC0) for stingers; Pixabay music for loops  | CC0 / Pixabay Content License | No loop-ready track verified; Pixabay has the standalone ban      |

## 6. Rejected options

| Option                                                 | Reason                                                                                              |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| Freesound CC BY, CC BY-NC and Sampling+ sounds         | These licenses need attribution; NC also bans commercial use (https://freesound.org/help/faq/)      |
| Freesound "Car Engine Loop" by qubodup (#147242)       | License shown is Attribution 4.0                                                                    |
| Freesound "Tank Engine Loop" by qubodup (#200303)      | Conflict: the text says CC0, but the license field shows Attribution 4.0. Treat it as attribution.  |
| OGA "Generic V8 Engine Sound"                          | The page has a "Copyright/Attribution Notice"; license NOT VERIFIED                                 |
| OGA "Car Engine Loop 96kHz, 4s"                        | License not visible; the OGA page blocks automated fetching. NOT VERIFIED.                          |
| ElevenLabs Free plan                                   | Non-commercial only; requires attribution                                                           |
| Epic Stock Media                                       | Bans making raw files "available to a third party in any way"                                       |
| GameDev Market                                         | Bans letting users "extract the asset", which is hard in a public web build                         |
| Fab packs                                              | The extraction and "object code" clause conflicts with plain files (clause NOT VERIFIED on fab.com) |
| Vinish.dev car engine loops                            | "Free with credit", so attribution is needed                                                        |
| Pond5, MuseHub ($9.99 Monster Trucks), Sounddogs       | Real monster truck recordings, but licenses NOT VERIFIED and they are not loops                     |
| Field recording of a real monster truck                | Cost NOT VERIFIED: I found no source for prices                                                     |
| rawcommit "engine-sound-synth" (browser loop exporter) | License NOT VERIFIED; useful only as a technique reference                                          |

## 7. Open questions for the developer

1. Is the game free or paid? Some licenses (Magic Sound Effects) allow only one commercial project.
2. Do you need Safari before 18.4? If yes, we must ship a second format.
3. Can you accept AI-assisted or synthesized loops, or must they be real recordings?
4. Will you spend time on engine-sim renders (Windows desktop app) if the pack sounds thin?
5. Do you want on-load and off-load sets (10–12 loops), or only on-load (5–6)?
6. What is your total audio download budget for the first load?
7. Should engine audio be mono and 3D-panned per truck, or stereo for the player only?
8. Do you want a supercharger whine layer? Only heyheythere ("a supercharged V8") offers one among the sources checked.
