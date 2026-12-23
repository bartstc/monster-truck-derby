# Monster Truck Derby: Music Direction, Adaptive System and Asset Research

**Recommendation: use original music in a "chip-rock" hybrid. That means heavy, half-time rock drums, overdriven guitar and bass, chiptune pulse/square leads, and comic brass and synth stabs, at 150–165 BPM. Deliver it as pre-rendered, bar-locked stems played through a small raw-Web-Audio "music director".** Layers rise with the number of trucks eliminated and with nearby combat. A quantised stinger hands over to a faster, key-raised "Final Showdown" cue when two trucks remain. Short one-shots cover KOs, star strikes, victory and defeat. The verified CC0/CC-BY assets below are good enough for temp or a jam build but not for shipping: none of them comes with true stems, so they cannot drive the layered system.

## TL;DR

- **Direction:** chip-rock hybrid at 150–165 BPM with a half-time feel. This genre lane is backed by derby precedent: FlatOut and Wreckfest use licensed metal and rock. Retro precedent cuts both ways. Shovel Knight kept real NES constraints, while Celeste's composer credits its sound to having no hardware limits. Retro flavour without strict chip limits suits a 3D game with a pixel-art look.
- **Adaptivity:** use vertical layering (4 stems per arena) driven by an intensity value with hysteresis, plus one horizontal switch to "Final Showdown". The switch is modelled on the Mario Kart final-lap idiom: faster tempo and a key change of about a semitone up, covered by a jingle. Evidence that adaptive music improves the experience is mixed. Some studies report more immersion, often alongside more stress, and several find no significant effect. Keep the system simple and playtest it.
- **Tech:** Ogg Opus stems (with an AAC fallback for Safari before 18.4), decoded with `decodeAudioData`, looped sample-accurately with `loopStart`/`loopEnd`, and scheduled with Chris Wilson's lookahead pattern on the audio clock. Unlock audio on the first garage click. Separate Music, SFX, Announcer and Engine buses, with ducking and low-mid EQ carving, keep the music clear of up to 8 engines. Mix to about -1 dBTP with a web-appropriate integrated loudness.

## Key Findings

### 1. What well-regarded pixel-art and platform games teach

| Lesson                                           | Evidence                                                                                                                                                                                                                                                                                                                                                                                                             | Implication for this game                                                                                                                               |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Retro limits are an aesthetic choice, not a rule | Shovel Knight was written in FamiTracker for the VRC6 expansion chip and could run on real hardware. Even so, Jake Kaufman chose not to "mute individual parts of the music to play sound effects the way a real NES would." Lena Raine started Celeste "way more focused around the 8-bit retro aesthetic" but says "the entire reason why the Celeste sound works is that I didn't have any hardware limitations." | Use chip timbres (pulse, triangle, noise, FM) as the _signature colour_, layered with real-sounding drums and guitars. Do not cap the number of voices. |
| "Wallpaper" loops versus motifs                  | Raine says the "older, retro style is to create a wallpaper of sound", whereas modern dynamic scores "rely on smaller motifs and ambiance to prevent the music from sounding too repetitive". She also says Celeste "got repetitive, but most people don't mind since the quality of the music was good enough".                                                                                                     | Matches are only 2–4 minutes, so a strong, hummable riff is fine. Add variation through layers and an A/B section per loop rather than through length.  |
| Plan the adaptive pieces from the start          | Raine says of Celeste: "a lot of the work… was simply building out the pieces to become as dynamic as they were for the game". She was brought on early, with build access.                                                                                                                                                                                                                                          | Write stems to a fixed grid (same BPM and bar count) before composing melodies. Retrofitting a finished linear track is the classic failure.            |
| Tooling                                          | Kaufman used FamiTracker for Shovel Knight, BambooTracker for Shovel Knight Dig and Furnace for Mina the Hollower.                                                                                                                                                                                                                                                                                                   | Furnace is a credible free tool for the chip layer. Render to WAV and combine with DAW guitars and drums.                                               |

**[Inference]** Platformers loop for minutes in one level. Here a single arena loop will play 2–4 times per match, and the same arena may be replayed many times in a session. Fatigue risk therefore comes from _repeated matches_, not from long single sessions. That argues for 2–3 alternate loops per arena later, not longer loops.

### 2. Racing, vehicle-combat and derby precedent

| Game                              | Music approach                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Takeaway                                                                                                                                                   |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mario Kart series                 | Since Double Dash!!, the final lap typically speeds the music up and raises it a half-step. Some tracks go a full step, and Baby Park speeds up on every lap. The Super Mario Wiki says Double Dash!!'s final lap raises pitch "by a semitone and its speed by 10%". The Custom Mario Kart Wii modding wiki (mkwiiki.org "Custom Music") has its final-lap tool apply "1.068x" speed plus +1 semitone, and suggests 6–20% tempo changes for custom tracks (a recommended setting, not measured game data). A final-lap jingle plays at the transition. | A **one-time escalation at a clear game milestone** (final two trucks) is the most recognisable "dynamic racing music" device.                             |
| Super Mario Bros. (timer warning) | A warning fanfare covers the jump to a faster version, so "the listener does not hear a jump from one tempo to another".                                                                                                                                                                                                                                                                                                                                                                                                                               | Use a **stinger to mask the cue swap and the key change**.                                                                                                 |
| Rocket League                     | A curated EDM/progressive-house playlist ("Rocket League Radio") by audio director Mike Ault, later with Monstercat. It is not adaptive.                                                                                                                                                                                                                                                                                                                                                                                                               | Electronic works for vehicle-sport energy, but a playlist gives no event response.                                                                         |
| FlatOut / FlatOut 2 / Wreckfest   | Licensed rock and metal (e.g. Megadeth, Rob Zombie and Papa Roach in FlatOut 2, and Finnish metal acts in Wreckfest).                                                                                                                                                                                                                                                                                                                                                                                                                                  | Genre expectation for **destruction derby is guitars**. Licensed songs are out of scope for an indie browser game, so get the genre through original work. |
| Disney Speedstorm (up to 8 karts) | Audio direction describes "compressors, sidechains, and auto-ducking" and frequency-carving. Engine and tyre sounds dip during drift and nitro, and constant tyre and ambient beds were cut as clutter.                                                                                                                                                                                                                                                                                                                                                | This is the closest documented analogue for the mix problem here: 8 vehicles plus music.                                                                   |

**[Unverified]** I did not find primary composer sources for Rock n' Roll Racing, Twisted Metal, Destruction Derby, Burnout, Micro Machines, Monster Jam or Horizon Chase in this research. They are not used as evidence here.

#### Candidate directions

| Direction                                                                                                                  | Benefits                                                                                                                                                                                                                                                  | Drawbacks                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. Chip-rock hybrid (recommended)**: half-time rock drums, drop-tuned guitar and bass, chip leads, brass and synth stabs | Fits derby genre expectations (FlatOut/Wreckfest) and the pixel look. A half-time feel at a fast BPM gives "heavy" (big backbeat) and "bouncy" (driving 8ths and chip arps) at once [Inference]. The leads sit in the mid range, above the engine rumble. | Guitars and bass compete with engines in the low mids, so EQ carving is mandatory. Real-sounding guitars need DAW work, so it is not "pure code". |
| **B. Electro / big-beat / synthwave** (Rocket League lane)                                                                 | Easy to stem and loop. Synth bass can be tightly controlled. CC0 examples exist (e.g. Pure Raceway, Bouncer).                                                                                                                                             | Less "monster truck". It risks feeling like a generic racer and is less comic.                                                                    |
| **C. Strict chiptune** (2A03/VRC6-style, made in Furnace)                                                                  | Tiny files, or synthesise live. Strong retro identity. Shovel Knight shows how far it can go.                                                                                                                                                             | Thin low end next to engines and impacts. Fatigues faster on repeat. Harder to sound "heavy". Celeste's composer moved _away_ from strict 8-bit.  |

**Recommendation: A**, with B-style synth bass allowed in the Parking arena for variety.

### 3. Adaptive music techniques and the evidence

- **Vertical layering**: synced stems whose gains change. Changes are instant and always on beat because every layer is already playing.
- **Horizontal re-sequencing**: swap segments at musical boundaries.
- **Stingers**: short one-shots over or between cues.
- **Quantised transitions**: changes land on the next beat or bar.
- **Hysteresis**: escalate fast, de-escalate slowly.

These are standard. Most shipped games mix vertical and horizontal approaches.

**Does adaptive music help? The evidence is mixed. Do not over-invest.**

- **For:**
  - A within-subjects VR study (N = 22, UCL/University of Birmingham, IEEE VR 2026) found adaptive generative music "increased immersion and presence, but also heightened tension and stress".
  - David Manuel Figueiredo Varela's University of Porto master's thesis, "Developing an Adaptive Music System for Video Games: Enhancing Immersion and Engagement Through Interactive Music", found the adaptive version "resulted in significantly more positive player experiences and greater immersion".
- **Against or null:**
  - Alphan Inan's Leiden LIACS thesis (2025–26), "Adaptive Music in Minecraft and its impact on the player experience", found adaptive music "had only a limited but still observable impact", with no statistically significant differences (small sample).
  - A Flappy-Bird-style study (N = 67), "Out of Tune? Nudging Player Behavior Through Background Music Pitch Modulation" (ACM, doi 10.1145/3744736.3749365), found that "modulating the pitch adaptively had no significant effects on player behavior".
  - Rogers et al. found music made time pass faster in VR but "no difference in PX components, including immersion".
  - Hutchings & McCormack's system paper "Adaptive Music Composition for Games" (IEEE Transactions on Games 2019, arXiv:1907.01154) notes that "like many adaptive music systems… there is no evaluation through user studies".
- **Low-quality claim:** a widely shared Medium post claims adaptive music gives "30% more immersion". It is a vendor blog, not peer reviewed. Treat it as marketing.

**Interpretation:** adaptivity reliably adds _arousal and tension_. That is desirable in a 2–4-minute brawl, but the same studies show stress rising too. Use few, legible state changes (start → escalation → showdown → result) rather than constant modulation, and A/B-test against a static loop.

### 4. Tempo, arousal and driving performance

- **Brodsky (2001)**, Transportation Research Part F 4(4):219–241. In a simulator, faster music tempo increased simulated speed and violations such as collisions, lane crossings and red lights. Heart rate was _not_ related to tempo, and Brodsky attributed the effect to distraction rather than arousal.
- **Cassidy & MacDonald (2010)** used a driving _game_. Self-selected music gave the best performance and experience, and experimenter-selected music the worst. Faster tempo produced "faster performance and increased inaccuracy for high-arousal music, but did not impact experience."
- **Karageorghis et al. (Ergonomics, 2021/22)**: fast-tempo music (130–140 BPM) versus slow (60–70 BPM) produced "more risky behaviours" in simulated driving.
- **Limits:**
  - These studies concern road-safety simulators, not arcade combat. In a derby, "riskier, faster" is the intended play.
  - A meta-analysis notes that few studies define BPM categories consistently.
  - Whether arousal or distraction is the mechanism is contested.
  - No study found here measured fatigue over repeated 3-minute matches.
- **[Inference] Practical reading:**
  - 150–165 BPM fits a high-energy brawl.
  - Self-selected music performs best, so a "music off / my own music" path is a legitimate feature, not a failure.
  - Keep the menu and results calmer (110–125 BPM) so arousal can come down between matches.

### 5. Mixing against engines, impacts and an announcer

- **Loudness references:**
  - Sony ASWG-R001 v1.10 (2013): -24 (±2) LKFS for home platforms, -18 (±2) LKFS for portable, true peak ≤ -1 dBTP, measured over at least 30 minutes.
  - AES TD1004 (online streaming): -16 to -20 LUFS.
  - Stephen Schappler's "Listening for Loudness in Video Games" (July 2013) measured nine AAA games: "The average program level of all 9 games is -18.5 LKFS" (VoxBooster's summary gives a range from BioShock Infinite at -11.8 to Skyrim at -26.0), and several exceeded true-peak limits.
  - There is no browser-game standard. **Proposal:** whole-game output at -16 to -18 LUFS integrated over a 30-minute session, with a -1 dBTP limiter on the master. Browsers sit next to YouTube and Spotify levels, and laptop speakers are quiet [Inference].
- **Ducking:**
  - Sidechain or bus-tween ducking is standard. Over-ducking is a documented complaint: Steam players say Sonic Racing: CrossWorlds' "sidechain ducking between the SFX and music is crazy aggressive", and turning the music down does not fix it.
  - **Proposal:** duck the music bus only for the announcer (-6 dB, 30 ms attack, 400 ms release) and for "big" events (explosion or player KO: -3 dB, 250 ms). Never duck for routine rams.
  - Apply ducking on a dedicated duck gain node so it never overwrites the player's Music slider.
- **Frequency allocation [Inference, verify by ear]:**
  - Engines and crushes own about 40–250 Hz.
  - Music bass and kick get a narrow lane. High-pass the music _bus_ at about 40 Hz and dynamically dip about 120–250 Hz by 2–4 dB when 4+ trucks are near the camera.
  - Put the music's identity in chip leads and guitars at 1–4 kHz.
  - Keep the announcer's presence band (about 2–4 kHz) clear by notching the leads 2 dB under voice.
  - Small laptop speakers reproduce little deep bass, so the riff must read in the mids.
- **Slider architecture:** Master, Music, SFX, Engine, Announcer, each a GainNode with a dB-scaled slider and a true mute at 0.

### 6. Browser implementation

- **Scheduling.** Chris Wilson's "A Tale of Two Clocks" (web.dev): JS timers "can easily be skewed by tens of milliseconds", so a timer only _looks ahead_ and every start or ramp is scheduled on `AudioContext.currentTime`. A common setting is a 25 ms tick with a 100 ms horizon. In a "Web Audio Scheduling Drift" test (abchaudary.me), lookahead driven by a setTimeout tick "queued 407 of 448 notes after their time (median 444 ms late)", while a worker tick "had 0 late notes" [single blog measurement]. **Use a Worker-driven tick.**
- **Sample-accurate stems.** Start all stem `AudioBufferSourceNode`s with the same `when`. Use `loop = true` plus `loopStart`/`loopEnd`. MDN notes that loopEnd is converted to "an exact sample frame offset within the buffer" and the loop runs from loopStart to loopEnd − 1/sampleRate. Put the intro (pickup) before `loopStart` in the same file to get intro-then-loop gaplessly.
- **Codecs (as of late 2026).**
  - Chrome and Firefox decode Opus in Ogg and WebM.
  - Safari added Opus in WebM in 17.4 and Ogg (Opus/Vorbis) in 18.4 (March 2025, macOS 15.4/iOS 18.4).
  - Joel Lof ran a 41-case test harness on an iPhone 16e (iOS 26.6.1 Safari, Chrome and Firefox) and on macOS Safari 26.6.2, Chrome 159 and Firefox 154. **Ogg Opus was "the only Opus container that passed all three APIs" (`<audio>`→Web Audio, `decodeAudioData` and WebCodecs) "across all six browsers"**.
  - Safari's decode paths disagree with each other (e.g. Opus-in-MP4 behaviour differs between macOS and iOS).
  - **Use `.ogg` (Opus) as primary and `.m4a` (AAC) as fallback**, selected by a decode-success probe rather than `canPlayType`.
  - [Unverified/Inference] Avoid MP3 for loops: encoder padding commonly breaks gapless looping. Decoded-buffer loops with explicit `loopStart`/`loopEnd` sidestep container gap issues.
- **Memory.**
  - Decoded PCM is 32-bit float: bytes = sampleRate × channels × 4 × seconds. At 48 kHz stereo that is 384 kB/s.
  - A 51.2 s stem (32 bars at 150 BPM) is about 19.7 MB. Four stems plus a showdown cue is about 100 MB.
  - One Howler tutorial claims a 5-minute track uses "~30MB"; by this arithmetic it would be about 115 MB at 48 kHz. Treat that figure as wrong.
  - **Budget:** decode only the current arena's set, release the others, and consider mono for drum-low and bass stems.
- **Autoplay.** Chrome (since 71): an AudioContext created before a gesture starts "suspended". Call `resume()` after a user gesture. The garage screen's first click or keypress is the natural unlock. Safari and Firefox behave similarly.
- **Hidden tab and pause.** On `visibilitychange` → hidden, call `ctx.suspend()` (the sim pauses too). On return, `resume()` and reschedule from the music director's bar clock. For in-game pause, keep music running through a 600–800 Hz low-pass at -8 dB (ramped over 150 ms) so un-pausing re-enters on the beat [proposal].
- **Libraries.**
  - **Howler** (about 7–9 kB) is excellent for SFX sprites and unlock handling, and can stream music with `html5:true`. It has no musical scheduling, and HTML5 streaming cannot sample-lock stems.
  - **Tone.js** (about 51 kB brotli) has a Transport that schedules ahead on the audio clock, but it is heavy if used only for playback.
  - **Three.js Audio** wraps Web Audio and is suited to positional SFX (engines), not stem sync [Inference].
  - **Recommendation:** a ~300-line raw Web Audio `MusicDirector`, with Three.js PositionalAudio or Howler for SFX sharing the same AudioContext.
- **Live synthesis versus stems.** Code synthesis (Tone.js, or tiny engines such as plonk at about 3.8 kB or ZzFXM) ships kilobytes instead of megabytes and can change tempo or key freely. It cannot produce convincing guitars, and it adds audio-thread voices on an integrated-GPU laptop [Inference]. Use **pre-rendered stems for music** and optionally **code-synthesised star-strike arpeggios** (they must follow the current key anyway).

### 7. Asset sourcing

- **Original composition (recommended).** Furnace or FamiTracker-style tools for chip parts, plus a DAW for drums and guitars.
- **Commission costs.** The GameSoundCon Game Audio Industry Survey 2025 (654 respondents) puts the AAA average at $1,871 per finished minute. Secondary reports of the same survey give indie figures of about **$407 median / $618 average per finished minute**, with top indie rates up to $2,100. The survey is not a random sample. The v1 set below is about 6–8 finished minutes, roughly **$2.5k–5k at indie median-to-average rates** [Inference from those figures].
- **AI generators.**
  - The US Copyright Office's Part 2 report (January 2025) says AI output is protected "only where a human author has determined sufficient expressive elements"; prompts alone don't qualify.
  - Suno grants commercial use on paid plans but "makes no representation or warranty that any copyright will vest in any Output".
  - Sources conflict on Udio: one 2026 review says current terms allow no downloads and only non-commercial use, while others say paid plans allow commercial use. Verify the live terms.
  - Practical risk: you may not own an asset that competitors can copy, and labels have sued both companies (some suits were since settled with licensing deals). **Not recommended for core cues.**
- **Content-ID.** Kevin MacLeod's own pages, as summarised by a streaming-safety site, note that third parties who copy his music or build on it can register it and file false claims that "can take months" to unwind. The same risk applies to any widely used CC track [Inference]. Original music, registered by you or not, is safest for streamers.

### 8. Accessibility and comfort

- Provide separate sliders (Master, Music, SFX, Engine, Announcer), a mono toggle (sum to mono after the master limiter), and a "music off" setting that leaves gameplay unchanged.
- **Never convey critical information only through music.** Final two, low HP and KO must also show visually and in SFX or announcer lines.
- Offer a "reduce intensity" option that caps layers at L2 and disables the showdown key change [Inference].
- Offer a "streamer-safe" note in settings once the soundtrack's provenance is confirmed.

## Details

### Cue list

Keys are chosen for drop-D/E guitar resonance and contrast between arenas. BPM is in quarter-note beats with a half-time drum feel in arena cues. "Bars" means 4/4 bars.

| Cue                 | Purpose                                                            | BPM                           | Key                                        | Bars / length                                   | Loop / one-shot          | Layers / stems                                                                                                                              | Trigger and transition rule                                                                                    | Set                                    |
| ------------------- | ------------------------------------------------------------------ | ----------------------------- | ------------------------------------------ | ----------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `menu_garage`       | Garage, truck/arena select; establishes main riff, calm            | 120                           | E minor (Dorian colour)                    | 4-bar intro + 32-bar loop (≈72 s)               | Loop                     | Single stereo mix (optional "selected truck" lead swap later)                                                                               | Starts at audio unlock. On "Start", fade out over 1 bar on the next bar line                                   | v1                                     |
| `countdown`         | 3-2-1-GO tension                                                   | Free (aligned to sim seconds) | E pedal                                    | ≈3.5 s                                          | One-shot                 | Riser + 3 hits + GO crash                                                                                                                   | Sim emits countdown start; GO time is known deterministically, so arena loop beat 1 is scheduled at exactly GO | v1                                     |
| `arena_junkyard`    | Main derby loop: rusty, grinding                                   | 152                           | E minor                                    | 2-bar pickup + 32-bar loop (A16 + B16 ≈ 50.5 s) | Loop                     | L0 Base (drums-light + bass), L1 Drive (full kit + rhythm gtr), L2 Lead (chip melody), L3 Chaos (brass stabs, tom fills, noise-chip sirens) | Starts at GO with L0+L1. Layers per state model                                                                | v1                                     |
| `arena_stadium`     | Big crowd anthem                                                   | 156                           | A major / Mixolydian                       | same structure                                  | Loop                     | same 4-stem scheme; L3 adds stomp-clap and crowd-chant synth                                                                                | same                                                                                                           | v1 (can reuse Junkyard in jam build)   |
| `arena_parking`     | Night, neon, synth-heavier                                         | 160                           | G minor                                    | same structure                                  | Loop                     | L0 synth bass + drums, L1 gtr, L2 FM lead, L3 arps                                                                                          | same                                                                                                           | later                                  |
| `showdown`          | Final two trucks                                                   | ≈166 (+≈8–9%)                 | arena key +1 semitone (shared v1: F minor) | 1-bar entry + 16-bar loop                       | Loop                     | Single full mix in v1; per-arena stems later                                                                                                | When aliveCount == 2: play `stg_showdown` on next bar; showdown beat 1 lands right after it                    | v1 shared, later per arena             |
| `stg_showdown`      | Masks cue and key change; announces final two                      | match outgoing                | resolves to new key                        | 1 bar                                           | One-shot                 | —                                                                                                                                           | Quantised to next bar line                                                                                     | v1                                     |
| `victory`           | Player is last truck                                               | 132                           | E major (Picardy lift)                     | ≈6 s                                            | One-shot, then `results` | —                                                                                                                                           | On match end (win). Hard-cut arena cue on the next beat with a crash tail                                      | v1                                     |
| `defeat`            | Player eliminated                                                  | 90                            | E minor, descending                        | ≈4 s                                            | One-shot                 | Comic "wah-wah" chip + gtr feedback                                                                                                         | On player KO. Arena music drops to L0 low-passed until results (spectating); defeat plays over it              | v1                                     |
| `results`           | Results / rematch                                                  | 116                           | E minor                                    | 16-bar loop (≈33 s)                             | Loop                     | Single mix                                                                                                                                  | After victory/defeat tail. "Rematch" goes to countdown                                                         | v1 (later: separate win/lose variants) |
| `pause`             | Pause menu                                                         | —                             | —                                          | —                                               | Filter state, not a file | Low-pass 700 Hz, -8 dB on music bus                                                                                                         | Ramp in 150 ms, out 150 ms; no restart                                                                         | v1                                     |
| `stg_ko_other`      | Any bot KO'd by a bot                                              | key-agnostic (percussive)     | —                                          | ½ bar                                           | One-shot                 | Drum fill + noise burst                                                                                                                     | Quantised to next beat; max 1 per bar                                                                          | v1                                     |
| `stg_ko_player`     | Player KOs a truck                                                 | current key                   | —                                          | 1 bar                                           | One-shot                 | Power chord + chip fanfare                                                                                                                  | Next beat; priority over all other stingers; triggers -3 dB 250 ms duck                                        | v1                                     |
| `stg_star_1..4`     | Strike scoring (flip, double flip, KO, power hit, slam, blast out) | current key                   | —                                          | 1–4 sixteenth-note arp notes                    | One-shot                 | Synthesised in code from current key                                                                                                        | Quantise to next 8th note; in a 250 ms window keep only the highest star count                                 | v1 (code), later recorded              |
| `stg_lowhp`         | Optional colour when player HP < 25%                               | current key                   | —                                          | loop                                            | Layer                    | Pulse "alarm" arp, quiet                                                                                                                    | Must be duplicated by HUD and SFX; never the only cue                                                          | later                                  |
| `arena_*_alt`       | Second loop per arena to fight session fatigue                     | ±4 BPM                        | relative key                               | 32 bars                                         | Loop                     | same scheme                                                                                                                                 | Alternate per match                                                                                            | later                                  |
| `stg_power_<truck>` | 10 short signature motifs per power (Thunder, Frost, …)            | current key                   | —                                          | ½–1 bar                                         | One-shot                 | Instrument per truck (e.g. Frost = glock/FM bell)                                                                                           | On power activation by player only                                                                             | later                                  |

**Minimum v1 set:** menu_garage, countdown, arena_junkyard (4 stems), arena_stadium (4 stems), showdown (shared), stg_showdown, victory, defeat, results, stg_ko_other, stg_ko_player, coded star arps, pause filter. That is about 7 finished minutes of music.

### Adaptive state model (design proposal; playtest all numbers)

**Inputs.** The renderer reads sim snapshots; the sim stays sound-agnostic.

- `alive / startCount`
- player HP fraction
- `heat`: count of rams or crushes within 25 m of the player in the last 6 s
- events: KO, star strike, match end, player out

**Intensity:**

`I = 0.5·elim + 0.3·heatN + 0.2·danger`

- `elim = 1 − (alive−2)/(startCount−2)`
- `heatN = min(heat/4, 1)`
- `danger = 1 − playerHP` (counted only when HP < 50%)

| State     | Enter when                    | Layers on                                 | Exit (hysteresis)                             |
| --------- | ----------------------------- | ----------------------------------------- | --------------------------------------------- |
| S1 Brawl  | GO                            | L0 + L1                                   | —                                             |
| S2 Heated | I ≥ 0.35, applied on next bar | + L2 lead                                 | I < 0.20 for 8 consecutive bars               |
| S3 Chaos  | I ≥ 0.65, next bar            | + L3                                      | I < 0.50 for 8 bars, then fade L3 over 2 bars |
| Showdown  | alive == 2 (and player alive) | `stg_showdown` → `showdown`               | Terminal until result                         |
| Spectate  | player KO'd, match continues  | L0 only, low-pass 1.2 kHz, `defeat` sting | Terminal                                      |
| Result    | match end                     | victory/defeat → results                  | —                                             |

**Rules:**

- Fade layers up over 1 beat and down over 2 bars, with ramps scheduled at the bar line.
- Allow at most one state change per 2 bars.
- With 4 trucks (3 bots), S3 may never trigger before showdown, which is acceptable. Tune weights so a 6-truck match reaches S3 at about 60–70% elapsed.
- Pause and hidden tab freeze the bar clock.

### Technical specification

- **Masters:** 48 kHz / 24-bit WAV. All stems of a cue have identical length and pickup, are rendered from bar 1 with tails cut at loopEnd, and are delivered with a matching "full mix" for QA.
- **Delivery:** Ogg Opus at 96–128 kbps stereo (Opus is natively 48 kHz) plus AAC `.m4a` at 128–160 kbps as fallback. Stingers can use 64–96 kbps.
- **Loudness:**
  - Full arena mix (all layers) at -16 LUFS integrated (±1), stems unnormalised relative to it.
  - Menu and results at -18 LUFS.
  - Stingers peak no more than 3 dB above the arena bed.
  - True peak ≤ -1 dBTP per file.
  - Measure whole-game output over a 30-minute session. These are proposals derived from ASWG-R001 and AES TD1004, not a standard.
- **Data:** `src/data/music.json` per cue: `{id, bpm, beatsPerBar:4, pickupBeats, loopStartSec, loopEndSec, key, stems:[...], showdownTarget}`. Compute `loopStartSec` from bars and BPM, not by ear.
- **Naming:** `mus_<cue>_<arena>_<bpm>_<key>_<bars>b_<stem>.ogg`, e.g. `mus_arena_junkyard_152_Em_32b_L2lead.ogg`, and `stg_<name>_<key|x>.ogg`.
- **Download budgets [proposal]:**
  - First paint about 0.6 MB (menu + countdown + stingers).
  - Each arena about 3–4 MB (4 stems × 52 s at 112 kbps ≈ 2.9 MB, plus showdown), fetched when the arena is selected in the garage.
  - Decoded RAM ≤ 120 MB for music at once.
- **Scheduling:**
  - Worker tick every 25 ms; schedule horizon 100 ms; all gain ramps via `setValueAtTime` + `linearRampToValueAtTime` at bar times.
  - The bar clock is `t0 + n·(240/bpm)`.
  - Sim events are queued with sim tick numbers. The director maps them to the next allowed beat or bar on the audio clock (accepting up to one bar of latency for state changes and one beat for stingers).

### Verified usable assets (temp, jam or reference)

Licences below were read from each OpenGameArt or Kenney page's licence field via search extracts. OpenGameArt blocks automated page loads, so re-check each page by hand before shipping.

| Asset                               | Author / URL                                                                                                                       | Licence                                                                  | Files / loop / stem info                                                         | Fit                                                                                                   |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Pure Raceway                        | MintoDog, https://opengameart.org/content/pure-raceway                                                                             | CC0                                                                      | MP3 + OGG; "loopable". Main 160 BPM plus a "Climax" final-lap version at 175 BPM | Synth racer; good temp for the showdown mechanic (B lane)                                             |
| Boss Battle #9 [Metal]              | nene, https://opengameart.org/content/boss-battle-9-metal                                                                          | CC0                                                                      | Separate opening WAV + loop WAV + MIDI; no stems                                 | Best temp for arena (A lane); MIDI usable as reference only (do not copy melody into the final score) |
| Boss Battle #2 [Symphonic Metal]    | nene, https://opengameart.org/content/boss-battle-2-symphonic-metal                                                                | CC0                                                                      | ZIP with opening + loop parts                                                    | Showdown temp                                                                                         |
| Boss Battle #6 Metal                | nene, https://opengameart.org/content/boss-battle-6-metal                                                                          | CC0                                                                      | WAV V1/V2                                                                        | Arena temp                                                                                            |
| As fast as you can                  | Centurion_of_war, https://opengameart.org/content/as-fast-as-you-can                                                               | CC0                                                                      | OGG, several versions; "Drums and Bass" companion (CC0)                          | Chiptune race temp                                                                                    |
| Techno DRIVE!!!                     | Centurion_of_war, https://opengameart.org/content/techno-drive                                                                     | CC-BY 4.0 (credit required)                                              | OGG; v2.5 chiptune and v2.6 heavy-metal variants; loopable                       | Closest to the hybrid lane                                                                            |
| Bouncer                             | Of Far Different Nature, https://opengameart.org/content/bouncer-0                                                                 | CC0                                                                      | WAV + MP3, not a seamless loop                                                   | Parking temp                                                                                          |
| Loop Box #4 (incl. Bouncer v2 loop) | Of Far Different Nature, https://opengameart.org/content/funky-house-bass-heavy-dnb-orchestral-dreamy-pads-hard-electro-loop-box-4 | CC-BY 4.0                                                                | OGG ZIP of seamless loops                                                        | Note: the loop version is CC-BY, unlike the CC0 original                                              |
| Ciptuned Rock tune                  | bertsz, https://opengameart.org/content/ciptuned-rock-tune                                                                         | CC0                                                                      | FLAC; short trailer piece; stems are off-site (not verified)                     | Menu/results temp                                                                                     |
| Music Jingles (85 assets)           | Kenney, https://kenney.nl/assets/music-jingles                                                                                     | CC0                                                                      | Short win/lose/transition jingles (format reported as OGG by a third party)      | Temp victory/defeat/KO stingers                                                                       |
| Incompetech catalogue               | Kevin MacLeod                                                                                                                      | CC BY 4.0, credit "Title" Kevin MacLeod (incompetech.com) + licence link | MP3; no stems                                                                    | Usable but carries content-ID false-claim risk; not recommended                                       |

No candidate provides true stems, so **none can drive the layered system**. Use them only for jam and temp builds or as style references.

## Recommendations

1. **Audit the repo first.** Music status is unknown. Check for existing tracks, licences and any audio code, and confirm that a shared AudioContext and bus graph exist.
2. **Lock the grid before composing.** Fix BPM, bars, pickup and key per cue in `music.json`, then brief the composer (or yourself) with the cue table and the 4-stem scheme.
3. **Build the MusicDirector with temp assets now.** Use Boss Battle #9 as the arena bed, Pure Raceway Climax as the showdown, and Kenney jingles as stingers. Get the bar clock, unlock, pause, visibility and showdown hand-off right before final music exists.
4. **Produce v1 originals in the chip-rock lane.** Commission (about $2.5k–5k at survey indie rates) or self-produce in Furnace plus a DAW. Insist on stems, the loop metadata and WAV masters.
5. **Mix last, on laptop speakers.** Use 8-bot matches with the announcer on, and check against the loudness targets.
6. **Ship accessibility settings** with music: sliders, mono, music-off, reduced intensity.

### Playtest checklist

- [ ] Audio starts on the first garage interaction in Chrome, Firefox and Safari (macOS and iOS 18.4+), and on Safari < 18.4 via the AAC fallback.
- [ ] No clicks or gaps at loop points over 10 consecutive loops; stems stay phase-locked (null-test the full-mix render against the summed stems).
- [ ] Arena beat 1 lands exactly at GO; the showdown stinger lands on a bar line in 20 of 20 trials.
- [ ] Main-thread stalls (GC, a heavy explosion frame) do not delay music events; check with throttled CPU in DevTools.
- [ ] Tab hidden for 60 s and returned: no burst of queued stingers, the music re-enters on the beat.
- [ ] Pause and unpause 10 times quickly: no gain drift, the slider value is preserved.
- [ ] With 8 trucks ramming near the camera, the main riff is audible on built-in laptop speakers at 50% system volume.
- [ ] The announcer is intelligible over S3 Chaos plus an explosion.
- [ ] Ducking is not audible as "pumping" during routine rams.
- [ ] Integrated loudness over a 30-minute session is in the target range; true peak ≤ -1 dBTP.
- [ ] State changes are felt but not distracting. Survey players on whether they noticed escalation, and on how annoying it is from 1 to 5.
- [ ] A/B: adaptive versus static loop for 10+ players. Compare enjoyment, perceived intensity and stress, and willingness to rematch. Keep adaptivity only if it wins or ties without extra stress complaints.
- [ ] After 10 back-to-back matches in one arena, record a fatigue rating. If 3/5 or worse, prioritise `arena_*_alt` loops.
- [ ] The music-off setting changes nothing about the information available (final two, low HP and KO are all visible).
- [ ] Mono toggle: no phase cancellation of leads.
- [ ] Decoded music memory stays within budget when switching arenas 5 times (no leaked buffers).

## Caveats

- **Weak sourcing:**
  - The Mario Kart tempo and key numbers come from the Super Mario Wiki and a Custom Mario Kart Wii modding wiki (mkwiiki.org), not Nintendo.
  - Sonic Racing: CrossWorlds' over-ducking is a single Steam forum report.
  - Library sizes come from third-party comparisons.
- **Adaptive-music research** mostly uses small samples, VR or non-racing games. Its applicability to a browser derby game is uncertain.
- **Driving-tempo studies** measure road-safety behaviour, not fun or arcade performance.
- **All BPMs, keys, thresholds, weights, loudness targets and budgets here are design proposals [Inference]** to be validated in playtests.
- **Browser codec behaviour, especially Safari, has changed release by release.** Re-test on current Safari before launch.
- **AI-music terms and law are moving.** Udio's terms are reported inconsistently across sources.
- No copyrighted melodies are reproduced here. The MIDI included with CC0 assets is CC0, but final cues should still be original.
