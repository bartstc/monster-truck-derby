# Ten Truck Voices: Engine and Nitro for Each Truck

Input for the coding agent. Written 2026-12-23. It answers the brief "ENGINE and NITRO for each of the 10 trucks".

**Status:** the sounds were built, tested in a browser and measured. Nobody has judged them by ear yet. The dev selects in the lab first. **Do not change the game before the dev gives the copied result.**

**What is a source and what is judgment:** facts from a source have a link. All parameter values, engine choices, signatures and comparisons with the powers are design judgment. The distances come from my own measurement.

## Short answer

- The character comes from four things, in this order: the firing pattern, the rpm range, one signature layer, and the tone.
- New values for the ten parameters are not enough. Only Bully works with them alone. The other trucks need a new firing pattern or one extra layer. `engine-core.js` has all of them.
- With the current settings, the new `engine-core.js` gave the same level as the old one in a test (−13.7 dB). So it can replace the old file first, with no intended change to the sound.
- No samples are necessary. All sounds are generated, so there are no licenses to track.

## Why the firing pattern matters

- Exhaust pulses, not combustion, make most of the exhaust sound ([Jalopnik](https://www.jalopnik.com/1963800/why-v6-engines-sound-different-from-v8s/)).
- Cross-plane and flat-plane V8s fire at the same 90 degree interval, but they sound different, because the sides fire in a different order ([Jalopnik](https://jalopnik.com/2097604/difference-between-even-firing-odd-firing-engines/)). The uneven flow of the cross-plane V8 makes the muscle car rumble. The flat-plane V8 is smoother and higher ([Motor Authority](https://motorauthority.com/news/1144083_science-why-different-types-of-engines-sound-the-way-they-do)).
- Straight-six engines are balanced and have a clear sound ([Toyota Times](https://toyotatimes.jp/en/series/sound/001_2.html)). This is why Frost and Nomad use one.

## Comparison of all trucks (version A)

| Truck      | Engine                   | rpm       | Firings per second, idle to top | Extra layer     | Nitro          | Signature in less than 1 s                     |
| ---------- | ------------------------ | --------- | ------------------------------- | --------------- | -------------- | ---------------------------------------------- |
| Thunder    | V8 cross-plane (current) | 700–4700  | 47–313                          | hum             | Coil boost     | Transformer hum inside a deep V8               |
| Junkburner | V8 with a dead cylinder  | 800–5000  | 53–333                          | turbine, rattle | Bad fuel       | A limping V8 with a jet that wobbles behind it |
| Frost      | Straight-six             | 900–6400  | 45–320                          | howl            | Cryo jet       | A clean, even note with no burble              |
| Mammoth    | V8 cross-plane (current) | 480–3300  | 32–220                          | growl           | Charge call    | An engine with a throat                        |
| Hades      | V8 cross-plane (current) | 750–5000  | 50–333                          | fire            | Forge bellows  | A furnace that roars even at idle              |
| Nomad      | Straight-six             | 600–3600  | 30–180                          | turbo           | Turbo and sand | A quiet, low engine and a turbo sneeze         |
| Bully      | V8 cross-plane (current) | 800–6200  | 53–413                          | none            | Eight flames   | Shaking idle and a screaming blower            |
| Hornet     | V8 flat-plane            | 1300–9000 | 87–600                          | howl            | Wasp sting     | The highest note of all, sharp and nervous     |
| Demolisher | Four-cylinder            | 650–2600  | 22–87                           | clatter, pump   | Air hammer     | Diesel clatter and a hydraulic whine           |
| Gladiator  | V6 odd-fire              | 900–5600  | 45–280                          | none            | Six-pipe spit  | A galloping, raspy six on short pipes          |

## Engine settings

A is the recommended version. B is the alternative in the lab. All values are 0 to 1.

| Truck        | Layout  | exhaust | bark | sub  | lope | blower | intake | crackle | dirt | open | size | Extra                             |
| ------------ | ------- | ------- | ---- | ---- | ---- | ------ | ------ | ------- | ---- | ---- | ---- | --------------------------------- |
| Today        | v8cross | 1       | 0.35 | 0.4  | 0.4  | 0.12   | 0.3    | 0.3     | 0.3  | 0.5  | 0.55 |                                   |
| Thunder A    | v8cross | 0.9     | 0.3  | 0.6  | 0.2  | 0.1    | 0.2    | 0.1     | 0.3  | 0.35 | 0.75 | hum 0.8                           |
| Thunder B    | v8cross | 0.65    | 0.2  | 0.7  | 0.1  | 0      | 0.15   | 0       | 0.3  | 0.25 | 0.8  | hum 1                             |
| Junkburner A | v8dead  | 0.85    | 0.6  | 0.3  | 0.8  | 0      | 0.2    | 0.7     | 0.45 | 0.55 | 0.45 | turbine 0.65, rattle 0.7          |
| Junkburner B | v8dead  | 0.5     | 0.5  | 0.25 | 1    | 0      | 0.1    | 0.5     | 0.4  | 0.5  | 0.45 | turbine 1, rattle 0.5             |
| Frost A      | i6      | 0.7     | 0.05 | 0.25 | 0    | 0.3    | 0.15   | 0       | 0.08 | 0.4  | 0.4  | howl 0.55                         |
| Frost B      | i6      | 0.45    | 0    | 0.2  | 0    | 0.2    | 0.1    | 0       | 0.04 | 0.3  | 0.35 | howl 0.95                         |
| Mammoth A    | v8cross | 1       | 0.55 | 0.6  | 1    | 0      | 0.25   | 0.1     | 0.45 | 0.4  | 1    | growl 1                           |
| Mammoth B    | v8cross | 1       | 0.6  | 0.55 | 0.85 | 0.35   | 0.3    | 0.2     | 0.5  | 0.5  | 1    | growl 0.75                        |
| Hades A      | v8cross | 0.5     | 0.3  | 0.35 | 0.15 | 0      | 0.3    | 0.2     | 0.5  | 0.3  | 0.8  | fire 0.9                          |
| Hades B      | v8cross | 0.35    | 0.3  | 0.45 | 0.1  | 0      | 0.2    | 0.1     | 0.8  | 0.22 | 0.9  | fire 1                            |
| Nomad A      | i6      | 0.8     | 0    | 0.7  | 0    | 0      | 0.05   | 0       | 0.12 | 0.04 | 0.8  | turbo 0.95, clatter 0.06          |
| Nomad B      | i6      | 0.9     | 0.2  | 0.6  | 0.1  | 0      | 0.15   | 0       | 0.3  | 0.18 | 0.9  | turbo 1, clatter 0.25             |
| Bully A      | v8cross | 1       | 0.5  | 0.75 | 1    | 0.8    | 0.5    | 0.6     | 0.4  | 0.6  | 0.8  |                                   |
| Bully B      | v8cross | 1       | 0.7  | 0.9  | 0.9  | 0.5    | 0.4    | 0.8     | 0.7  | 0.55 | 0.9  |                                   |
| Hornet A     | v8flat  | 0.8     | 0.3  | 0.08 | 0.05 | 0      | 0.5    | 0.35    | 0.25 | 1    | 0.08 | howl 0.5                          |
| Hornet B     | v8flat  | 0.7     | 0.5  | 0    | 0.1  | 0      | 0.3    | 0.5     | 0.45 | 1    | 0    | howl 0.75                         |
| Demolisher A | i4      | 1       | 0.3  | 0.45 | 0.15 | 0      | 0.1    | 0       | 0.35 | 0.3  | 0.8  | clatter 0.9, pump 0.7             |
| Demolisher B | i4      | 1       | 0.45 | 0.5  | 0.35 | 0      | 0.1    | 0       | 0.45 | 0.35 | 0.9  | clatter 1, pump 0.35, rattle 0.35 |
| Gladiator A  | v6odd   | 1       | 1    | 0    | 0.3  | 0      | 0.75   | 0.8     | 0.3  | 1    | 0.05 |                                   |
| Gladiator B  | v6odd   | 1       | 1    | 0.08 | 0.5  | 0      | 0.9    | 1       | 0.5  | 1    | 0.15 |                                   |

## Truck by truck

### 1. Thunder

**Engine:** Large cross-plane V8, low rpm, with an electric drive sound.

- Idle: Slow, soft burble. A 100 Hz buzz and small sparks sit on top.
- Low rpm: Deep and steady. The buzz is still clear.
- Full throttle: The V8 grows, and a coil whine climbs with the rpm.
- High rpm: Full but not sharp. The top is low, so it stays heavy.
- Lift-off: The V8 drops first. The hum stays.

**Nitro, "Coil boost":** The snap replaces the bang. The coil tear replaces the fire.

- Keep: whoomp -12 dB, rumble -10 dB, tail -14 dB. Remove: bang, roar, jet, flutter. Add: zap 0 dB, coil 1 dB.
- Pitch -2 semitones, drive 6 dB.

**Signature:** Transformer hum inside a deep V8.

**Conflict to avoid:** Keep it below the power sound. Its power also uses hum and sparks, so no bolts in the engine.

**Recordings:** None verified. The hum is synthesized.

### 2. Junkburner

**Engine:** Worn cross-plane V8 with one dead cylinder, plus a small jet turbine.

- Idle: It limps: one beat is missing. Loose metal shakes.
- Low rpm: Rough and uneven. The turbine whine is already there.
- Full throttle: The turbine reacts about 0.8 s late and wobbles.
- High rpm: Whine and roar together, never steady.
- Lift-off: Pops, and the turbine takes long to come down.

**Nitro, "Bad fuel":** No thick roar and no low kick, because Full Send owns those.

- Keep: bang -14 dB, tail -9 dB. Remove: whoomp, roar, jet, flutter, rumble. Add: cough 0 dB, surge -1 dB, chain -5 dB.
- Pitch 0 semitones, drive 9 dB.

**Signature:** A limping V8 with a jet that wobbles behind it.

**Conflict to avoid:** The brief shows the flames at the two normal pipes, not at the jet. So the jet belongs to the engine sound, and the nitro is bad fuel.

**Recordings:** [Jet start and fast idle](https://freesound.org/people/craigsmith/sounds/437895/), CC0, 4:03. [F16 start-up](https://freesound.org/s/322178), CC0.

### 3. Frost

**Engine:** Straight-six, even firing, with a thin supercharger.

- Idle: Smooth, quiet, no shake.
- Low rpm: An even hum.
- Full throttle: A clean howl that climbs without dirt.
- High rpm: Nearly a sung note.
- Lift-off: It simply fades. No pops.

**Nitro, "Cryo jet":** No fire at all: cold gas and a hollow wind.

- Keep: none. Remove: whoomp, bang, roar, jet, flutter, rumble, tail. Add: whip -10 dB, cold -3 dB, glide 0 dB, freeze -4 dB.
- Pitch 1 semitones, drive 2 dB.

**Signature:** A clean, even note with no burble.

**Conflict to avoid:** The quiet icy loop of Cryo Mode must stay audible, so this engine has little noise above 3 kHz.

**Recordings:** [Straight-six race car](https://freesound.org/s/185151), CC0, 1:01.

### 4. Mammoth

**Engine:** Very large, slow cross-plane V8 on two thick side pipes.

- Idle: Separate, heavy beats, near 32 firings a second.
- Low rpm: A growl shaped by two moving throat resonances.
- Full throttle: The throat opens. It sounds like an animal under effort.
- High rpm: Still low, because the top is 3300 rpm.
- Lift-off: It breathes out slowly.

**Nitro, "Charge call":** The trunk blast replaces the bang. Bellow replaces the jet.

- Keep: rumble -5 dB, roar -10 dB. Remove: whoomp, bang, jet, flutter, tail. Add: trunk 0 dB, bellow -2 dB, stomp -3 dB.
- Pitch -3 semitones, drive 8 dB.

**Signature:** An engine with a throat.

**Conflict to avoid:** The stomps in the nitro must be quieter than the stomps of Stampede.

**Recordings:** [Elephant trumpeting](https://freesound.org/s/437949), CC0, 0:22. Useful as a reference for the trunk blast.

### 5. Hades

**Engine:** Cross-plane V8 with a constant furnace noise.

- Idle: The fire is louder than the V8.
- Low rpm: Pressure and a slow pulse.
- Full throttle: The fire swells before the exhaust does.
- High rpm: Dense and distorted.
- Lift-off: The V8 falls. The fire remains.

**Nitro, "Forge bellows":** So the nitro has none of those: a chimney howl and pumped bellows.

- Keep: whoomp -3 dB, rumble -8 dB, tail -14 dB. Remove: bang, roar, jet, flutter. Add: chimney 0 dB, bellows -1 dB.
- Pitch -2 semitones, drive 8 dB.

**Signature:** A furnace that roars even at idle.

**Conflict to avoid:** Ignite owns burner roar, jet, crackle and hiss.

**Recordings:** None verified.

### 6. Nomad

**Engine:** Straight-six turbo diesel, strongly muffled.

- Idle: Low, even, calm.
- Low rpm: A soft rumble.
- Full throttle: The exhaust stays quiet. A turbo whistle climbs.
- High rpm: More whistle, little extra noise.
- Lift-off: A short psshh. This is the signature.

**Nitro, "Turbo and sand":** No bang. A climbing whistle, sand, and a blow-off.

- Keep: rumble -2 dB. Remove: whoomp, bang, roar, jet, flutter, tail. Add: spool -7 dB, sand 0 dB, whistle -20 dB, vent -1 dB.
- Pitch -2 semitones, drive 3 dB.

**Signature:** A quiet, low engine and a turbo sneeze.

**Conflict to avoid:** It is quiet by tone, not by volume. Loudness is matched to the other trucks.

**Recordings:** None verified. [Truck engine](https://freesound.org/s/345336): license not checked.

### 7. Bully

**Engine:** Classic supercharged cross-plane V8.

- Idle: It shakes. Some beats are weak, some are strong.
- Low rpm: The strongest burble of all.
- Full throttle: The blower screams over the exhaust.
- High rpm: Loud, wide, distorted.
- Lift-off: Many pops from eight pipes.

**Nitro, "Eight flames":** Closest to the nitro of today. The others move away from it.

- Keep: bang 0 dB, whoomp -4 dB, roar -2 dB, flutter -2 dB, rumble -7 dB, tail -1 dB. Remove: jet. Add: scream -8 dB.
- Pitch -3 semitones, drive 14 dB.

**Signature:** Shaking idle and a screaming blower.

**Conflict to avoid:** Keep the blower whine for this truck. Others have a hood blower too, but it must stay low for them.

**Recordings:** [Open header V8 cars](https://freesound.org/s/432508), CC0, 2:29. [Supercharged V8, rough idle](https://freesound.org/s/213976), CC0. Listening only: [Hot rod, big supercharger](https://freesound.org/s/144454), **needs attribution, do not ship**.

### 8. Hornet

**Engine:** Flat-plane V8 behind the driver, small pipes.

- Idle: High and restless.
- Low rpm: Thin, even buzz.
- Full throttle: It climbs very fast.
- High rpm: Up to 600 firings a second, the highest of all.
- Lift-off: It drops at once, with small crackles.

**Nitro, "Wasp sting":** A 0.3 s zip, then buzz. Sting also has an air whip, so the zip must stay thin.

- Keep: jet -6 dB, bang -12 dB. Remove: whoomp, roar, flutter, rumble, tail. Add: whip 0 dB, wasp -1 dB.
- Pitch 2 semitones, drive 4 dB.

**Signature:** The highest note of all, sharp and nervous.

**Conflict to avoid:** This engine can tire the ear first. If so, reduce Clean howl before the volume.

**Recordings:** None verified. Search for "flat-plane V8" recordings to listen to.

### 9. Demolisher

**Engine:** Four-cylinder industrial diesel with a hydraulic pump.

- Idle: Slow chug. You can nearly count the beats (22 a second).
- Low rpm: Hard clatter on every beat.
- Full throttle: More weight. The pump whine sags under load.
- High rpm: Only 2600 rpm: it works, it does not race.
- Lift-off: The clatter thins. The pump runs on.

**Nitro, "Air hammer":** An air hammer, not fire.

- Keep: bang -9 dB, rumble -9 dB. Remove: whoomp, roar, jet, flutter, tail. Add: hammer 0 dB, valve -3 dB.
- Pitch 0 semitones, drive 7 dB.

**Signature:** Diesel clatter and a hydraulic whine.

**Conflict to avoid:** Wrecking Ball uses a diesel winch and chain, so there is no chain here.

**Recordings:** None verified. [Magirus-Deutz V8 truck](https://freesound.org/s/276477): license not found on the page. Listening only.

### 10. Gladiator

**Engine:** Odd-fire V6 on six short open pipes, no blower.

- Idle: A gallop: short gap, long gap.
- Low rpm: Dry and raspy, no sub.
- Full throttle: Torn, with much intake noise.
- High rpm: Raw and bright.
- Lift-off: Dry cracks, left and right.

**Nitro, "Six-pipe spit":** Six quick shots, then a rasp.

- Keep: tail -6 dB. Remove: whoomp, bang, roar, jet, flutter, rumble. Add: spit 1 dB, rasp 0 dB.
- Pitch 2 semitones, drive 6 dB.

**Signature:** A galloping, raspy six on short pipes.

**Conflict to avoid:** No clear ring and no thin steel hum, because Blades owns them.

**Recordings:** None verified. Search for "odd-fire V6" recordings to listen to.

## Check of the similar groups

`fingerprint.py` compares the spectrum and the rhythm of two sounds. A larger number means more different. The middle value for all pairs is 8.7 dB for the engines and 12.3 dB for the nitros. It is a warning tool. It does not prove that a person hears the difference.

| Pair                 | Engine | Nitro | What separates them                                                                                     |
| -------------------- | ------ | ----- | ------------------------------------------------------------------------------------------------------- |
| bully / gladiator    | 8.7    | 9.2   | Even burble with sub and blower, against a dry gallop with no sub and no blower                         |
| junkburner / hades   | 6.9    | 7.5   | Unsteady, high turbine whine and a missing beat, against steady, low furnace pressure                   |
| thunder / mammoth    | 5.7    | 12.1  | Electric buzz that does not follow the rpm, against a throat that moves with the throttle               |
| mammoth / demolisher | 8.4    | 13.3  | Animal growl, against hard clatter and pump whine                                                       |
| thunder / demolisher | 7.1    | 11.3  | Smooth burble with hum, against slow, separate knocks                                                   |
| nomad / demolisher   | 9.8    | 9.7   | Quiet, even six with a turbo, against a loud four with clatter. Never give Nomad more than 0.25 clatter |

**Watch these pairs:** Thunder and Mammoth engines, Frost and Mammoth engines (5.5), Thunder and Hades nitros (5.6), Frost and Hornet nitros (6.3). They are the closest ones in version A.

The guessing game in the lab is the real test. Pairs that the dev mixes up are in `guessing.mix` in the copied result. Fix those pairs first.

## Order of work, best value first

| Step | Trucks                     | Work                                                                                            |
| ---- | -------------------------- | ----------------------------------------------------------------------------------------------- |
| 1    | All                        | Replace the engine core with the new one. Keep the current settings. Check that nothing changes |
| 2    | Bully                      | Values only                                                                                     |
| 3    | Hornet, Gladiator, Frost   | New firing pattern and rpm range. Large difference, little code                                 |
| 4    | Demolisher, Mammoth, Nomad | One or two extra layers each                                                                    |
| 5    | Hades, Thunder, Junkburner | Extra layers that must not hide their powers. Test with the power sound                         |
| 6    | All                        | Nitro layers. Render them once, then export to Ogg like the current ones                        |

## Integration notes

1. Add to each `src/data/trucks/*.json`, or to one sound file: `layout`, `rpm`, `p`, `trim`, and the nitro recipe. Use the values from the copied result, not from this file.
2. The game sends 850–6000 rpm now. Change it to 0..1 and map it to the rpm range of the truck.
3. Send `{ def: { layout, rpm, p } }` to the worklet when the truck changes, and lower the engine gain for about 35 ms, because the pattern restarts.
4. Always use `trim`. It gives all trucks the same loudness at 70% rpm with full throttle.
5. The base layers of the nitro (whoomp, bang and others) come from the same generator as the first lab. If the Ogg files in the game were changed after that, compare them by ear.
6. `force()` in `nitro-dsp.js` creates objects. Do not call it each frame.
7. The engine used about 1.5–5% of one CPU core in Node here. Measure it on a slow computer.
8. One change per build. Ask before a change of more than 300 lines or 3 files. Do not change `src/sim/`.

## Not verified

- No CC0 recording of an odd-fire V6, a flat-plane V8, an industrial diesel or a furnace was verified.
- The CC0 licenses of 432508, 213976 and 322178 were read in search results. Open the page again before you ship a file.
- Nobody has tested the engines over the crashes and the powers. This is the next listening test.

## Files

| File                                  | Purpose                                                  |
| ------------------------------------- | -------------------------------------------------------- |
| `index.html`                          | The lab. It needs a web server                           |
| `trucks.js`                           | All settings for the ten trucks                          |
| `engine-core.js`, `engine-worklet.js` | The engine                                               |
| `nitro-dsp.js`                        | The nitro layers and the player                          |
| `fingerprint.py`                      | Measures which trucks are too alike. It needs Playwright |
