# Truck Look

This document gives the target look of the trucks: the reference pictures, the parts, the paint and the limits. The
physics of the truck are in [physics.md](./physics.md). The pipeline is in [rendering.md](./rendering.md).

## Reference Pictures

The pictures are style references only. Their licenses are not known, and one has a stock photo watermark. Do not copy
them, do not trace them, and do not use them as textures. They are not assets of the game, so they have no row in
`ASSETS.md`. Remove them before the repository becomes public.

| Picture                                                                                 | What we take from it                                                                                     |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| ![Red car with flat tones and a light roof](./references/truck-flat-tones.png)          | Large areas of flat color, a lighter roof, a trim line along the side, a grille with clear vertical bars |
| ![Orange car with rust and moss](./references/truck-rust-moss.png)                      | Moss on the roof, the hood and the edges, rust areas, dark wheels with spokes                            |
| ![Orange car with a black outline and bright rims](./references/truck-dark-outline.png) | Dark outline, light top edges and dark lower sides, windows with a reflection, bright rims, wide tires   |
| ![Long green pickup with two exhaust pipes](./references/truck-long-pickup.png)         | Long hood, cabin and bed, rims in a bright color, bright shock absorbers                                 |
| ![Olive pickup with an extended cabin](./references/truck-extended-cab.png)             | **The proportions:** a cabin with two side windows, a long bed, a wheelbase of almost 2 wheel diameters  |
| ![Blue car in a neon city](./references/palette-neon-city.png)                          | **The colors:** blue and violet body, cyan edges, magenta light at the rear, dark navy ground            |
| ![Car in the rain with magenta smoke](./references/palette-neon-rain.png)               | **The colors:** dark blue night, strong magenta and cyan, very small areas of green                      |
| ![Purple coupe with black outlines](./references/style-purple-coupe.png)                | **The pixel style:** large clean areas, dark lower body, light upper edges, black outline, bright rims   |
| ![Purple car at sunset](./references/style-purple-sunset.png)                           | **The pixel style:** clear tones on the body, windows with reflections                                   |
| ![Silver car at a station](./references/style-sunset-station.png)                       | **The pixel style:** smooth curves and detailed lamps. Later: a rich background                          |
| ![Blue show truck](./references/truck-show-body.png)                                    | **The form:** curved body above the tires, roll cage in the open bed, visible tubes, deep bright rims    |

The dev prefers the pixel style of the three "style" pictures, but not their colors. Do not copy the name, the logos or
the paint of the show truck.

The first three pictures show the paint style, but their rust and moss are replaced (D020). Ours is a monster truck: a
long pickup body, high above four very large wheels.

## Proportions

The length of the chassis is 4.7 m and the wheelbase is 3.4 m, with wheels of 1.6 m (D021). From the front, the hood has
1.3 m, the cabin 1.85 m and the bed 1.6 m. Keep these shares when the length changes.

## Size on the Screen

The number of art pixels limits the detail. The width of the truck changes with its direction. In a screenshot,
the truck has approximately 85 art pixels at a `viewHeight` of 18. The table uses the same factor of 5.7.

| Art resolution | `viewHeight` | Art pixels for each meter | Width of the truck | Width of the view |
| -------------- | ------------ | ------------------------- | ------------------ | ----------------- |
| 480×270        | 26           | 10                        | 59                 | 46 m              |
| 480×270        | 18 (now)     | 15                        | 85                 | 32 m              |
| 640×360        | 26           | 14                        | 79                 | 46 m              |
| 640×360        | 22           | 16                        | 93                 | 39 m              |

The car is approximately 45 art pixels wide in the first picture, and approximately 130 in the other two. A closer
camera shows less of the arena, and that is a problem at 25 m/s. Thus, D019 in [decisions.md](../decisions.md) keeps 480×270.

## Parts

Each part is at least 2 art pixels wide in the game. Smaller parts flicker when the truck turns.

| Part    | Detail                                                                                                                                                                                                                            |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hood    | Goes down to the nose in a curve, with a supercharger in the center                                                                                                                                                               |
| Cabin   | Extended: sloped front and rear windows, two side windows on each side, pillars in the body color, a curved roof with a light bar and a round sign                                                                                |
| Sides   | Two doors on each side with dark seams, a neon line, side mirrors, side skirts with a neon edge                                                                                                                                   |
| Arches  | Round wheel arches, cut into the body, with curved fenders that stand out. Dark inside                                                                                                                                            |
| Nose    | A cyan light strip over the full nose, with a bracket at each end, and two slits below it. A small grille, a bumper from bent tubes                                                                                               |
| Rear    | Open cargo bed with the large part of the type (for example the jet of Junkburner), tail lights in the shape of the type, a bumper from bent tubes                                                                                |
| Chassis | Dark frame with tubes to the axles, two axles and four shock absorbers, all visible between the body and the wheels                                                                                                               |
| Wheels  | Wide tires that bulge out over the rim, almost black, with a bright line on the shoulder and 7 large tread blocks. The gaps are the notches. A small, recessed rim with a cyan ring, 5 spokes and a hub. The spokes show the spin |

Small puffs of smoke come from the two exhaust pipes (`exhaustSmoke` in `src/data/render.json`). During the boost, the
flames replace them. All trucks share one pool of 160 puffs and one draw call.

The game shows only the beams on the floor. The ground symbols are hidden, but their code stays (`SHOW_SYMBOLS` in
`src/render/ground-light.ts`, D083). Each type has its own ground symbol, refer to [characters.md](./characters.md). The base is a rune circle and two cyan
beams on the floor (`groundLight` in `src/data/weather/`). The circle is 1.4 times as long
as the truck. It has a magenta ring with 12 ticks, a cyan inner ring, a hexagon and four runes, all in lines of one art
pixel. It turns slowly, and it pulses during the boost. The glow around it fades from magenta to violet in 3 levels, and the
beams fade in 5 levels, with a Bayer dither between the levels (`src/render/ground-light.frag`). They stay flat on the floor, become smaller in a jump, and stop at the walls. A ramp hides them.

The axles and the shock absorbers follow the suspension of each wheel. The body keeps the sizes in
`src/data/trucks/*.json`. The look never changes the colliders.

## Paint

- **Curves.** The body is a shell through many cross-sections (`bodySection` in `src/render/truck-geometry.ts`). Faces
  that meet at a small angle get smooth normals. A toon material then gives 3 flat tones, not a gradient.
- **Tones.** Each material has three flat tones: a light top, a middle side and a dark lower part. There are no
  gradients.
- **Paint maps.** Small pixel pictures that we draw as text in `src/data/truck-paint/default.json`. Each character is a
  palette color. They give the neon lines, the door seams and the window reflections.
  They use `NearestFilter`, and they have one texel for each art pixel at most.
- **Neon.** Cyan is at the front and on the edges. Magenta is at the rear. Acid green is only for the tank in the
  bed. The body stays violet, so that the neon is clear.
- **Lights.** The boost shows two flames from the pipes under the rear bumper. They are blocks with clear steps, and their length changes every 5 ticks. The
  brake makes the rear strips bright. Both also ask
  `LightBudget` for a magenta point light behind the truck. Only the two nearest trucks get one. Its values are `rearGlow` in `src/data/render.json`.
- **Outline.** `OutlinePass` makes it. Do not model it. It has the darkest violet (D026).

| Surface                  | Ramp of `neon-night.json`                                              |
| ------------------------ | ---------------------------------------------------------------------- |
| Body                     | `violet`. The hood and the roof are partly `cyan`                      |
| Tank in the bed          | `acid`                                                                 |
| Windows                  | `navy`, with one reflection from `cyan` and a small one from `magenta` |
| Lamps                    | `cyan` at the front, `magenta` at the rear                             |
| Tires, chassis           | `ink` and the darkest `navy`                                           |
| Rims                     | `chrome` spokes, a ring from `cyan`, a hub from `magenta`              |
| Bumpers, shock absorbers | `chrome`                                                               |

## Limits

- 7 draw calls for each truck, and one more each for the flames and the brake lamps while they are on: one for the light on the floor, one body, four wheels, and one instanced mesh for the axles and the shock absorbers. A
  frame also draws the truck for the shadow, the reflection and the silhouette behind objects. All parts use one material with vertex colors
  and one paint texture.
- 3,500 triangles for each truck. The truck has approximately 3,300, because the curves need more faces. The limit was
  3,000 before D023.
- Phase 3 detaches the hood, the doors and the bumpers. Thus, one function in `src/render/truck-geometry.ts` makes each
  part before the merge. The doors are only paint now, so Phase 3 must give them geometry.

## Checklist for the Dev

- [ ] The truck is clearly a monster truck from all directions, also without the outline.
- [ ] The front and the rear are clear at first sight.
- [ ] The grille, the windows, the rims and the neon lines are visible at the normal camera distance.
- [ ] No detail flickers when the truck makes a slow full turn.
- [ ] Next to the reference pictures, the number of tones and the contrast are similar.
