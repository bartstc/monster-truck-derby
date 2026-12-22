# Arena art research: realistic pixel-art arenas for Monster Truck Derby

The ground, not the light, is what will make our arenas look real. Drop the ×4 ground multiplier. Author each ground as a low-chroma ramp, keyed to light levels and sitting about one photographic stop below physically correct exposure. Draw its detail on a screen-aligned, world-anchored pixel grid so it never repeats. Let ground pixels snap only to that arena's environment colors.

## TL;DR

- **Art direction:** "muted daylight diorama." Grounds sit in OKLab L 0.30–0.57 with chroma at or below 0.055 for dirt and at or below 0.012 for asphalt. Trucks keep the bright, saturated end of the palette. Detail comes from 2–4 m color zones, 0.5–3 m clusters and 1-px grains on a 45°-rotated grid, not from per-texel noise.
- **Darker arenas?** The answer is yes for the Stadium and Parking grounds, and no for "everything." Real dry clay soil reflects 0.15–0.35 of sunlight, and aged asphalt 0.10–0.18. We should render grounds about one stop below that, which lowers the target L by roughly 0.06–0.10, and keep walls, paint and props at their natural values. The Junkyard is already dark and stays as it is.
- **Top fixes in order:** (1) ramp-indexed ground lighting instead of ×4, (2) palette lookup gated by surface ID, (3) procedural world-space grain on a screen-aligned grid, (4) macro zones plus decals (ruts, cracks, stains), (5) tall landmarks placed only on the two far edges, plus a silhouette pass for trucks behind near-side geometry.

## Summary

**Scope and honesty note.** I had no access to the repository. I did not open or check any file, and no file names or decision numbers below are verified. Reference screenshots were not attached, so I used the text descriptions. I did not make test images. The OKLab values were computed by hand with Ottosson's published matrices, not in code. Expected error is about ±0.0005 in L. Re-run them in code before freezing palettes (see Caveats).

**Art direction.** The three arenas should be three _materials_ first and three _moods_ second.

- **Stadium: "packed brown clay under a hazy sun."** Real monster-truck tracks are clay-heavy. For the Monster Jam build at Rocket Mortgage FieldHouse, the dirt supplier Randy Spraggins (Special-T Tracks) told cleveland.com (Feb 2024) that the mix is "about 70% clay and around 30% sand," and crews water the track to keep the dust down. So the floor reads as brown packed dirt with loose, lighter patches, not as yellow beach sand.
- **Parking: "a sun-bleached mall lot."** Mid-grey worn asphalt, darker fresh patches and sealant, white and yellow paint, concrete curbs and grass islands.
- **Junkyard: "dark neon scrap yard."** Keep the navy identity. Add oily dirt, rust and metal so the ground looks used.

All three use the same rules: one sun, flat toon steps, a 1-px outline, the same ramp structure, and trucks as the brightest and most saturated objects.

**Five changes with the most effect for the work:**

1. **Replace the ×4 ground multiplier with ramp-indexed lighting** [changes current choice; probably D040–D043]. Ground light picks a ramp index (sun, half and shadow) instead of multiplying color. The colors the dev approves are the colors on screen.
2. **Gate the palette lookup by surface ID** [changes the palette step; probably D019/D020]. Ground and arena pixels choose only from the arena's environment colors. Truck and effect pixels use the full palette. This removes "asphalt became teal" by construction.
3. **Draw grain on a screen-aligned grid in world space.** Rotate the ground grid by the camera yaw (45°) and stretch it by 1/sin(37°) ≈ 1.66 along the view direction. One texel then lands on one art pixel. Fill it with an integer hash instead of a repeating texture. This removes the diamonds and the repetition.
4. **Add three-scale ground recipes and decals.** Macro zones of 2–20 m, clusters of 0.5–3 m, and sparse 1–2 px grains, plus ruts, cracks and stains as instanced decals.
5. **Place landmarks on the far edges only, and add an occluded-truck silhouette.** The camera rotation is fixed, so put tall content (stands, light towers, big screen, mall facade) on the two edges at the top of the screen. Keep the near edges low, and draw trucks hidden by the bank or fence as flat silhouettes.

## 1. Principles: "realistic, but in pixel form"

Each rule gives a reason and a source. The tags mark my own observations ([Inference]) and opinions ([Opinion]).

1. **Value first, and grounds stay below the trucks.** Grounds use L 0.30–0.57 in sun. Truck lit tones sit mostly at L 0.65 or above (computed: `#ff8a2a` L 0.749, `#ffc84a` 0.860, `#c08a58` 0.676). _Reason:_ the player must read trucks at up to 144 km/h. Dense, equally bright environment art hurts readability; PC Gamer's review of Brigador names "the readability of the art" as a pain point. [Inference] for the thresholds.
2. **Real grounds are dark, so start from albedo.** Fresh asphalt is about 0.04–0.05 and pavements more than five years old average 0.12 ± 0.03 (LBNL report LBNL-43442, Pomerantz et al.). Dry clay soil is 0.15–0.35 and dry sandy soil 0.25–0.45 (Endre Dobos, "Albedo," Encyclopedia of Soil Science, 2003). For a neutral color, L = ∛Y, so 0.05 → L 0.37, 0.12 → 0.49 and 0.25 → 0.63 (computed). _Reason:_ the ×4 multiplier pushed sand to "pale cream," which is physically wrong.
3. **Muted means low chroma, not just low light.** Sunlit dirt has C ≤ 0.055, asphalt C ≤ 0.012, and shadows lose chroma (dirt shadow `#34302a` C 0.012). _Reason:_ the dev's "garish" complaint followed bright, saturated sand. [Inference]
4. **Clusters, not noise.** Grains form 2–6 px clusters, one ramp step from the base, covering 15–25% of pixels, with empty areas in between. _Reason:_ Slynyrd (Raymond Schlitter) warns that texture "will only add unnecessary noise" if not treated with care. He advises placing "texture details in select areas and leaving empty areas where the texture is implied," and notes that "a perfectly homogenous texture can appear unnatural and too busy."
5. **Few colors per texture.** Use 3–4 tones per material in any one area. _Reason:_ Schlitter's top-down tiles post says that with too many colors "the texture will become blurry" and that "strong contrasting colors in the case of a texture pattern may result in displeasing noise."
6. **Contrast materials against each other.** Busy dirt sits next to calm paint or concrete, and grass next to asphalt. _Reason:_ Schlitter: "a busy texture next to another busy texture may exhaust the eyes with too much noise."
7. **Pixels belong to the world, not the screen.** Grain and dither are anchored to world texel coordinates, and the camera snaps. _Reason:_ David Holland's camera fix ("snap the camera to a view-aligned, texel-sized grid" and then "shift it back in screen space by the snap error"). Lucas Pope told Game Developer he "put off the problem for a long time, couple years," and his November 2017 TIGSource devlog describes updating the dither texture "to keep its pattern moving with the scene."
8. **Light is flat and shapes are clean.** Use hard toon steps, a 1-px outline on silhouettes, and no outline between ground and ground. Holland describes the direct lighting as "trying to be clean, flat, and minimal." Richness comes from volumetrics and particles, not from shading noise.
9. **Wet surfaces darken and gain gloss, by material.** Rough, porous materials (dirt, concrete, rust) darken strongly. Sealed ones (paint, truck metal) do not darken, but they reflect. Angstrom's measurements, cited by Lekner & Dorf (1988), give dry sand 0.182 → wet 0.091, so one stop. Lagarde: "Wet surface are diffusively darker and specularly brighter," and "not all materials are subject to a darkening of the diffuse term, either plastic or metal."
10. **Wet color is deeper, not greyer.** Raise chroma by about 10–20% in the wet ramps. Lagarde, summarizing Twomey et al., says "wet surface color is more saturated than dry surface color."
11. **Wear tells the story, and lighter is more worn on asphalt.** Asphalt "tends to get lighter as it ages, due to oxidation and wearing of the binder, revealing the lighter-colored aggregate" (ACPA). So wheel paths and drive lanes are lighter, and fresh patches and crack sealant are darker. On dirt, ruts are darker (damp, compacted) and crests are lighter (dry and loose). The dirt part is [Inference].
12. **Suggest what the camera cannot see.** Long shadows from off-screen towers and stands, cloud shadows, and lamp pools hint at things outside the view. Holland implements cloud shadows as a global noise texture fed into the lighting.

## 2. Look sheets

**Color rule for all sheets.** I computed every hex value below in OKLab: L, then C, then h. Ground colors are selected only from the arena's environment set (see section 3, "gated LUT"). "Shared" means the color already exists in the 33 shared colors.

### 2.1 Stadium, sunny ("dirt-day")

**Mood:** a hazy afternoon at a used demolition show. Warm, dusty and calm.

| Role                   | Hex                         | L / C / h          | Use                                                   |
| ---------------------- | --------------------------- | ------------------ | ----------------------------------------------------- |
| rut, contact shadow    | `#2e1a16` (shared brown[0]) | 0.243 / 0.033 / 32 | rut bottoms, shadow under trucks, wet clods           |
| dirt shadow            | `#382a1e`                   | 0.298 / 0.029 / 62 | sun shadows on dirt                                   |
| dirt shade             | `#4b3a2a`                   | 0.363 / 0.035 / 65 | half-lit slopes, valley floor                         |
| **dirt base (packed)** | `#5f4a35`                   | 0.426 / 0.043 / 66 | 55–65% of the floor                                   |
| dirt loose             | `#735b41`                   | 0.489 / 0.050 / 69 | loose zones, mound tops                               |
| dirt crest, dust       | `#8a7254`                   | 0.567 / 0.053 / 73 | sparse grains, ridge lips (≤ 5% of pixels)            |
| structure shadow       | `#34302a`                   | 0.311 / 0.012 / 78 | shadows of stands and towers on dirt                  |
| bank shade             | `#5c564c`                   | 0.456 / 0.018 / 81 | bank faces away from the sun                          |
| bank lit               | `#8c8576`                   | 0.619 / 0.024 / 86 | lit bank (pale but muted)                             |
| wall cap, concrete     | `#aaa596`                   | 0.722 / 0.022 / 92 | cap and the "light upper edge"                        |
| bank stripe            | `#b8481a` (shared hazard)   | 0.547 / 0.156 / 40 | one 0.6 m orange band, the only saturated arena color |

- **Drop** the near-black browns we used to correct the multiplier. Do not use `#261c14`: it is ΔE 0.019 from shared `#2e1a16`, so use that shared color instead.
- **Ground recipe:**
  - _Macro, 5–20 m._ Low-frequency world noise picks between base and loose, about 65/35, with irregular areas of 4–12 m. Add a darker damp ring 3–5 m wide at the valley bottom, at one step darker. Add two or three lighter, smoother "groomed" lanes 4–6 m wide around the ring.
  - _Meso, 0.5–3 m._ Use clods and scuffs: jittered cells of 0.4–1.2 m, where 20–30% of cells shift one step lighter or darker. Add ruts as paired dark strips about 0.7–1.0 m wide, curving around the valley, with a lighter 1-px lip on the sun side. Add 6–10 dirt mounds of 2–4 m with a lit top, a mid flank and a shadow foot.
  - _Micro, 1–2 px._ On the screen-aligned grid, use 2×1 and 1×1 grains one step from the local base, at 15–20% coverage. Put more on loose areas and almost none in ruts.
- **Light and shadow:** a hard sun shadow two steps darker on dirt (base → `#382a1e`). Put the half-lit step on bank slopes. Truck contact shadows use `#2e1a16`. Use cloud shadows at most at 0.1, so they stay subtle.
- **Weather effects:** a few dust puffs behind trucks in loose zones only, in dirt-loose and crest tones. No fog.
- **Props:** barrels, tire stacks and cones. Add crushed cars as obstacles (they need colliders). Add dirt mounds as decals now; colliders can come later.
- **Landmarks:** a big screen and stands on the two far edges. Four light towers whose long shadows fall into the bowl. A painted logo circle in the valley in a faded bone color, in the environment set as `#aaa596`.
- **Avoid:** yellow (h 80–95 with C > 0.06), the hazard color outside the stripe, 1-px salt-and-pepper noise, and visibly straight texture rows.

### 2.2 Stadium, rain

**Mood:** overcast evening, wet clay and dark ruts with standing water.

- **Ground:** shift the ramp down one stop. Wet base = `#4b3a2a` (L 0.363), wet shade = `#382a1e`, ruts = `#2e1a16`. This follows Angstrom's sand ratio, 0.182 → 0.091 (one stop, L × 0.794): the dry base at 0.426 becomes about 0.34. Crests use `#5f4a35`. There are no sun shadows; only contact shadows remain.
- **Puddles:** only in ruts and the valley bottom, about 15% share. That is where Lagarde says water collects: "in ground crack, gap and deformation." Use reflection 0.25 with a brown tint. Muddy water reflects only the brightest lamps and truck neon.
- **Splashes:** brown droplets (`#4b3a2a` and `#5f4a35`), not white. Rain streaks at 0.3.
- **Light:** lamp pools and light shafts as now. **Set "cyan in the sunlight" to 0** [changes the shared rain value; probably D040–D043]. Cyan on brown dirt makes teal spots.
- **Avoid:** turning the whole floor into one dark brown. Keep the macro zones visible, one step apart.

### 2.3 Parking, sunny ("asphalt-day")

**Mood:** a bright, worn mall lot at noon. Neutral grey, crisp paint and green islands.

| Role                      | Hex                            | L / C / h           | Use                                |
| ------------------------- | ------------------------------ | ------------------- | ---------------------------------- |
| oil, crack                | `#18181a`                      | 0.210 / 0.004 / –   | oil stains, crack lines, drains    |
| asphalt shadow            | `#26262a`                      | 0.270 / 0.007 / –   | sun shadows                        |
| fresh patch, sealant      | `#35353a`                      | 0.330 / 0.005 / –   | patches, sealed crack bands        |
| asphalt shade             | `#44444c` (existing violet[0]) | 0.390 / 0.013 / 286 | half-lit areas, curb faces         |
| **asphalt base (aged)**   | `#5a5856`                      | 0.462 / 0.004 / –   | 60% of the lot                     |
| worn wheel path           | `#6f6c66`                      | 0.532 / 0.010 / 85  | drive lanes, bay entries           |
| aggregate, concrete shade | `#8a8679`                      | 0.620 / 0.020 / 93  | grains, curb shade                 |
| concrete lit              | `#aaa596`                      | 0.722 / 0.022 / 92  | curbs, sidewalk, light upper edges |
| worn white paint          | `#c9c7bc`                      | 0.828 / 0.015 / 98  | bay lines, arrows                  |
| curb yellow               | `#b8962e`                      | 0.686 / 0.124 / 90  | thick curb paint (muted, not volt) |
| yellow shade              | `#7d6626`                      | 0.520 / 0.087 / 89  | yellow paint in shade, worn yellow |
| grass dark                | `#2f4424`                      | 0.360 / 0.059 / 136 | grass in shade, edges              |
| grass lit                 | `#43602f`                      | 0.453 / 0.082 / 134 | grass islands                      |

- **Drop** `#47464a`: it is ΔE 0.010 from the existing `#44444c`.
- **Ground recipe:**
  - _Macro._ Drive lanes 6–7 m wide get worn wheel paths in two bands 1.5–2 m wide. Bays stay at base. Scatter 3–6 m fresh-patch rectangles, one or two per screen.
  - _Meso._ Use crack networks of 1-px lines in 2–5 m polylines, branching at about 30–60°. Add oil stains of 0.8–1.5 m under bay centers, in two tones (oil, sealant), with irregular edges. Add sealant bands 2–3 px wide along some cracks.
  - _Micro._ Aggregate specks of 1 px in `#6f6c66` on base and `#8a8679` on worn areas, at 8–12% coverage.
  - _Paint._ Bay lines 0.1 m wide, which is 1–2 px. Break them with 10–20% missing pixels where wheels cross. Curbs get a yellow top face, a yellow-shade front and a concrete-shade bottom.
- **Light and shadow:** shadows on asphalt drop two steps (base → `#26262a`). Lamp-post shadows are long, thin 1-px lines, which read well on flat asphalt.
- **Props:** concrete curbs (low colliders), grass islands with low shrubs, double street lamps, guard rails, bins, sign boards, cart corrals and trees as 2–4 tone blob canopies.
- **Landmarks:** the mall facade and entrance canopy on the far edges. Painted lane arrows and a big "P" or bay-row letters in faded white. Grass islands as fixed islands of green.
- **Avoid:** blue-grey asphalt (h ~286 with C > 0.015 drifts toward truck blues), pure-white paint (`#ffffff` reads as UI) and uniform cracks.

### 2.4 Parking, rain

**Mood:** a wet grey afternoon, mirror-like lot, lamps on.

- **Ground:** wet asphalt drops about one step: base becomes `#44444c` and worn becomes `#5a5856`. Paint is a sealed material, so it darkens only slightly: white becomes `#aaa596` in shade and stays `#c9c7bc` in light. Curb concrete darkens one step. Grass darkens to `#2f4424` and lit grass stays.
- **Puddles:** share 0.35, in bays, low corners and along curbs. Use reflection 0.5 and vertical reflection streaks under lamps. Lagarde observes that water in small cracks "disappear[s] quicker than puddle." Keep cracks dark rather than reflective.
- **Splashes:** pale grey (`#8a8679`), and short spray behind fast trucks.
- **Light:** lamp pools on wet asphalt use the full LUT through the effects flag, so warm lamp color survives. Set cyan in sunlight to 0, or at most 0.1.
- **Avoid:** reflections of the trucks brighter than the trucks themselves. Cap reflection L at the truck's mid tone.

### 2.5 Junkyard, sunny (neon night stays the identity)

**Mood:** a dark, hard, used scrap yard with neon accents. This is the shared dark baseline.

- **Palette:** keep `navy` (`#141a42 #26337a #4259b0`). Add greasy dirt `#1a1a2a` (L 0.226, C 0.031, h 284) and `#262838` (L 0.282). Add rust `#4a2c26` (L 0.329, C 0.046, h 32) and `#6e3e2c` (L 0.418, C 0.073, h 41). Add oil `#18181a`.
- **Ground recipe:** replace the 5 m checkerboard. Use navy as packed ground in macro areas of 6–15 m. Add greasy-dirt drifts along walls and scrap piles. Add rust stains of 0.5–2 m under scrap and barrels. Add 1-px metal scraps and bolts in `chrome[0]` at 3–5% coverage near piles only.
- **Props and landmarks:** a crane, scrap piles and a crusher on the far edges. Stacked cars as obstacles. Neon signs.
- **Avoid:** the checkerboard (it reads as a game grid, not as a ground). Keep rust chroma at or below 0.075: `#6e3e2c` is ΔE 0.052 from Mammoth's `#5a3424`, so gating is needed.

### 2.6 Junkyard, rain

The current tuning (×1, puddles at 0.5) was made for this arena, so keep it. Add rust darkening by one step. Keep metal undarkened, but give it highlights.

## 3. Technique comparison

| Technique                                                          | Visual effect                                | Work                                                 | Perf. cost                              | Risk                                                                                                    | Hard limits                              |
| ------------------------------------------------------------------ | -------------------------------------------- | ---------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| **Ramp-indexed ground lighting** (light → ramp index, no multiply) | Exact, approved colors, and wet ramp control | Medium (ground shader, ramp data)                    | ~0                                      | Point lights need extra steps, so lamp light moves to the effects pass                                  | OK                                       |
| **Gated LUT by surface ID** (env LUT + full LUT)                   | No teal or yellow jumps                      | Low–medium (second 32³ LUT, ID read in palette pass) | One extra texture read per pixel        | Effects over ground need an "fx" flag, or flames lose orange                                            | OK (still last color step)               |
| More neutral ramps only                                            | Fewer jumps                                  | Low                                                  | 0                                       | Does not fix it: 9 of 26 proposed ground tones still have a truck color as nearest neighbour (computed) | OK                                       |
| Controlled dither (world-anchored Bayer)                           | Smooth macro transitions                     | Low                                                  | ~0                                      | Shimmer if anchored to the screen                                                                       | OK if world-anchored                     |
| **Procedural world-space hash grain, screen-aligned grid**         | No repetition, 1-px stable grains            | Low–medium                                           | A few ALU ops × 129,600 px              | Grid stretch must match 37°/45° exactly                                                                 | OK                                       |
| Current repeating texture (10–16 m)                                | Repeats 2–3× per view                        | –                                                    | Lowest                                  | Visible repetition                                                                                      | OK                                       |
| Quilez technique 1/3 (offset tiles, index blend)                   | Breaks repetition                            | Low                                                  | 2–4 fetches                             | Its blending creates mixed texels, and nearest filtering gives hard seams                               | Blends conflict with nearest and palette |
| Heitz–Neyret / Burley histogram-preserving tiling                  | Contrast-preserving stochastic tiling        | High                                                 | ~3 fetches + LUT                        | Pointless after palette quantization                                                                    | Designed for filtered textures           |
| Wang tiles (Cohen et al. 2003)                                     | Non-periodic tiles                           | Medium–high (author 8–18 tiles)                      | 1 fetch + index map                     | Authoring, and diamond artifacts are noted in a later patent                                            | OK                                       |
| **Decals (ruts, cracks, stains, paint)**                           | Wear, story, landmarks                       | Medium                                               | 1 instanced draw per decal type         | Must follow terrain height                                                                              | OK (draw calls)                          |
| Terrain-following tracks and floor light                           | Fixes valley errors                          | Medium                                               | ~0                                      | Needs a height function per arena                                                                       | OK                                       |
| Puddle mask + reflection                                           | Rain realism                                 | Exists; needs per-material masks                     | Existing pass                           | Too dark or too mirror-like                                                                             | OK                                       |
| **Occluded-truck silhouette**                                      | Trucks never lost                            | Low–medium (depth-greater pass)                      | +1 draw per truck, or one combined pass | Silhouette color must be a palette color                                                                | OK                                       |
| Dither cutout of near-side walls                                   | Shows the area behind                        | Low                                                  | ~0                                      | Holes read as noise in pixel art                                                                        | OK                                       |
| Cloud shadows (world noise)                                        | Sunny depth, off-screen sky                  | Low                                                  | ~0                                      | Large dark patches hide the ground read                                                                 | OK                                       |
| Per-arena weather overrides                                        | Stadium and Parking rain tuned               | Low (JSON merge)                                     | 0                                       | More files to tune                                                                                      | OK                                       |
| Palette 40 → ~48 colors (15 env per arena)                         | More ground tones                            | Low                                                  | 0                                       | More tuning                                                                                             | OK                                       |

**Why the hash grain beats tiling for us.** Each output pixel samples exactly one texel and the palette re-quantizes everything, so the filtered-texture techniques (Quilez, Heitz–Neyret) solve a problem we do not have. Quilez's methods rely on blending and texture gradients to hide seams. Heitz and Neyret's goal is preserving the histogram under blending. A per-texel integer hash has no period at all.

## 4. Examples

I checked these sources by reading articles and papers. I did not play the games or watch the videos for this report.

1. **t3ssel8r (Unity 3D pixel art, YouTube).** _Works:_ procedural outlines with highlights only on convex edges, and cloud shadows on grass (as described by Holland). _Does not transfer:_ lush grass fields; our arenas are mostly bare ground. _We use:_ convex-edge highlights on wall caps, curbs and scrap edges, the "light upper edge" the dev likes. Note that t3ssel8r has not published his pipeline; descriptions are secondhand.
2. **David Holland, "3D Pixel Art Rendering" (2024).** _Works:_ the snap-plus-shift camera, a four-neighbour outline kernel, cloud-shadow noise, planar reflections for water, and Pixel Composer for rain and splash sprites. _Does not transfer:_ his volumetric rays cost "~1.7ms" on a GTX 1060 laptop at 640×360, which is too costly for a browser target unless kept small. _We use:_ cloud shadows, flat light, 2D sprite splashes, and his warning that outline settings "need to be tweaked to fit each scene."
3. **Dylan Ebert, "Texel Splatting" (arXiv 2603.14587, 2026).** _Works:_ it explains why the orthographic camera plus snap is stable ("every pixel shifts by the same amount, and a single snap corrects all of them"). _Does not transfer:_ the perspective cubemap method. _We use:_ confirmation that our orthographic choice makes world-anchored grains stable under translation. Zoom (18 → 21 m) is the remaining instability.
4. **Return of the Obra Dinn (Lucas Pope).** _Works:_ dither tied to the scene rather than the screen. _Does not transfer:_ 1-bit full-screen dither. _We use:_ world-anchored dither only in macro transitions, fog and floor light.
5. **Dead Cells (Thomas Vasseur, Game Developer, 2018).** _Works:_ 3D models rendered tiny without anti-aliasing, with toon steps, so it reads as pixel art. _Does not transfer:_ pre-rendered frames. _We use:_ the lesson that a small set of flat light steps beats smooth shading at low resolution. In the original article he writes: "we still haven't found any solution for flickering pixels for instance."
6. **Brigador (Stellar Jockeys).** _Works:_ dense, destructible isometric cities with vehicles, built from 3D models baked into sprites ("64 rotations for vehicles"). _Does not transfer:_ pre-rendered sprites (rejected for our trucks). _We use:_ the warning; PC Gamer flagged "the readability of the art" during movement. Our ground must stay calmer than Brigador's cities.
7. **The Last Night (Odd Tales, Tim Soret).** _Works:_ real 3D floors with pixel art, rain splashing on neon in real time, and fog with light scattering. Soret: fog with scattering "profoundly changed the whole atmosphere." _Does not transfer:_ side view and depth of field. _We use:_ scattered lamp light in rain for the Junkyard and Parking.
8. **art of rally (Funselektor).** _Works:_ a high, top-down camera with readable low-poly stages in rain, fog, snow and night, staged like a diorama. _Does not transfer:_ smooth shading and perspective. _We use:_ the diorama mindset. Material and weather read from flat color areas and edge props, not from texture detail.
9. **Slynyrd Pixelblogs 2 and 20 (Raymond Schlitter).** These are tutorials rather than games. _We use:_ the rules on clusters, color limits and contrast in section 1.

## 5. Build plan

Each step can be judged in the game before the next one starts.

1. **Stadium dirt, sunny, color only.** Ramp-indexed ground lighting and the six dirt tones; remove ×4 for the Stadium [changes current choice; probably D040–D043]. _Judge:_ "brown, not yellow, not garish."
2. **Gated LUT** for ground and arena IDs, plus an fx flag from the effects pass [changes the palette step; probably D019/D020]. _Judge:_ no teal or yellow specks on the Stadium.
3. **Screen-aligned hash grain** on the Stadium. Texel size 1/15 m across, 1/(15 × 0.602) ≈ 0.111 m along the view direction, with the grid rotated 45° [changes the ground texture; probably D026]. _Judge:_ fine, sandy, no diamonds, no repetition.
4. **Macro zones + meso clusters** on the Stadium. _Judge:_ drive across the arena and see no repeated pattern; the floor looks used.
5. **Ruts, mounds as decals, and terrain-following tracks and floor light.** _Judge:_ tracks sit correctly in the valley.
6. **Stadium rain:** wet ramp, puddles in ruts and the valley, cyan 0, per-arena weather override [new per-arena weather; probably D040–D043]. _Judge:_ wet, but trucks still pop.
7. **Stadium edge:** stands, screen and towers on the far edges, low props near, and the occluded-truck silhouette. _Judge:_ you know where you are; no truck is lost behind the bank.
8. **Parking as a rectangle.** Arena data gets width and depth [simulation change; probably D067]. Propose 120 × 80 m [Opinion]. Add the asphalt ramp, wheel paths, cracks, oil and paint.
9. **Parking props and landmarks:** curbs, grass islands, lamps, rails and the facade on the far edges.
10. **Parking rain.**
11. **Junkyard ground upgrade** (drop the checkerboard; add dirt and rust).
12. **Collidable obstacles** (crushed cars, mounds, curbs) [simulation change].

## 6. Acceptance checklist

**All arenas:**

- The dev sees no repeated pattern while driving across the arena.
- No ground pixel shows a truck color, apart from the planned bank stripe and the shared dark brown.
- Grains do not shimmer while driving; they may shimmer briefly during the 18 → 21 m zoom.
- In a screenshot, every truck is the brightest or most saturated object in its 10 m area.
- Each material is named correctly by someone who has not seen it before.

**Stadium sunny:**

- The floor reads as brown clay-dirt, not yellow sand and not cream.
- Ruts, mounds and groomed lanes are visible.
- The stands or towers can be seen or inferred from any spot.

**Stadium rain:**

- The floor is clearly wetter and darker, with puddles only in low spots.
- The Mammoth (brown) truck stays readable on wet dirt.

**Parking sunny:**

- Asphalt reads as worn mid-grey with lighter wheel paths.
- Yellow curbs and grass islands read at a glance.
- There is no teal or blue cast.

**Parking rain:**

- The lot reads as wet asphalt with lamp reflections.
- Paint lines stay visible.

**Junkyard (both weathers):**

- The neon identity is unchanged.
- The ground looks like oily dirt, not a checkerboard.

## 7. Open questions for the dev

1. **Darker arenas overall?** _Recommendation:_ no. Darken and desaturate the Stadium and Parking grounds by about one stop; keep walls, paint and props natural, and keep the Junkyard as it is.
2. **Parking size?** _Recommendation:_ 120 × 80 m, to keep a play area similar to 100 × 100 m.
3. **Stadium bank stripe: shared hazard orange or a new muted orange?** _Recommendation:_ the shared hazard now; a muted orange later, if it competes with trucks.
4. **Collidable props now or later?** _Recommendation:_ later. Visual decals first (steps 1–7); colliders in step 12.
5. **Should zoom snap to fixed levels?** _Recommendation:_ keep continuous zoom but make the transition quick. Grain is only exact at 18 m.
6. **Mammoth on brown dirt?** _Recommendation:_ accept it, with the outline and the hue gap (dirt h 62–73 vs Mammoth h 32–63). Revisit if testers lose it.

## Caveats

- **Repository:** not accessed. File names and decision numbers (D019, D020, D026, D040–D043, D067) are tentative mappings by topic, [Unverified].
- **OKLab values:** computed by hand with Ottosson's published formulas, not in code. Expected error is about ±0.0005 in L and ±0.0003 in a and b. Some margins are 0.003 or less (`#735b41`, `#7d6626`, `#43602f`, `#4a2c26`). Re-run in code before freezing palettes.
- **Nearest-neighbour check:** under plain global nearest-color, 9 of the 26 proposed ground tones have a truck color as their nearest palette neighbour. Under the proposed gated rule, ground pixels can select only from the environment set, so none can map to a truck color, by construction. The deliberate exceptions are the shared dark brown and the hazard stripe.
- **Albedo to L:** the conversion assumes neutral color and treats broadband solar albedo as visible luminance. The exposure argument is [Inference].
- **Real-world dirt mix:** the "70% clay, 30% sand" figure is the statement of one dirt supplier, Randy Spraggins, reported by cleveland.com, not a standard.
- **Not opened:** t3ssel8r's videos, Pope's TIGSource post (seen only through secondary write-ups) and the Jensen et al. wet-materials paper.
- **Test images:** none were made.
