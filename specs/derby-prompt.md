# Monster Truck Derby — Implementation Guide Pack for a Claude Code Agent

Build it as a vanilla Three.js + Rapier game inside a stripped-down React/Vite shell. Render true 3D through an orthographic, pixel-snapped 3/4 camera into a ~480×270 render target, then apply depth/normal outlines, a palette LUT with Bayer dithering, and a nearest-neighbour integer upscale. Run all gameplay in a pure-TypeScript, fixed-60 Hz simulation driven only by input commands. Do not use ply2d (sprite stacking) or react-three-fiber as the core renderer.

**TL;DR**

- **Look.** Low-res real 3D beats sprite stacking, pre-rendered sprites and voxels for this game. ply2d's own README says to use a 3D engine instead when you need perspective cameras, dynamic shadow maps, or already load Three.js. Use an orthographic camera, because grid snapping only removes pixel shimmer under orthographic projection. Theme v1 as a "rusted dusk junkyard" with a ~24–32 colour LUT palette.
- **Feel and multiplayer.** Use Rapier (`@dimforge/rapier3d-compat`) with `DynamicRayCastVehicleController`. Rapier's docs state the WASM/JS build is fully cross-platform deterministic, and `takeSnapshot()` serialises the world. Put all gameplay in a `sim/` package that never imports Three.js or React. Players and bots both emit the same `InputCommand`. Later, Colyseus (authoritative rooms, binary delta patches) or geckos.io (UDP via WebRTC) can host the same sim in Node.
- **Assets and process.** Ship v1 with CC0 assets only: a Kenney/RGSDev monster truck, Kenney Car Kit and Quaternius cars as junk, Sonniss GDC bundles plus ZzFX for SFX, and Lospec palettes. Track every file in `ASSETS.md`. From the template keep Vite, strict TS, ESLint/Prettier/Husky, Vitest, Playwright, madge, the CLAUDE.md/spec workflow and Zustand. Remove Chakra, Router, React Query, i18next, XState, RHF, MSW and the Fastify demo.

Each `## File:` heading below becomes its own Markdown file under `docs/agent/`. CLAUDE.md goes at the repo root.

---

## File: docs/agent/00-overview-architecture.md

### Goals for v1

- One arena, one monster truck model, keyboard only, player vs. 3–7 bots, last truck standing.
- The game must feel weighty and bouncy rather than realistic, and read as pixel art in motion with no shimmer.
- Every gameplay decision runs in a deterministic, render-free simulation so online multiplayer can be added without a rewrite.

### Layered architecture (hard boundaries)

```
src/
  sim/        # PURE TS. Rapier + game rules. No three, no react, no DOM, no Math.random.
  render/     # Three.js. Reads sim snapshots, interpolates, draws. Never mutates sim.
  audio/      # Web Audio. Consumes sim events + interpolated state.
  input/      # Keyboard -> InputCommand. Bots also produce InputCommand (in sim/ai).
  ui/         # React: menus, results, settings, debug overlay. Reads a throttled store.
  data/       # JSON/TS data: trucks, arenas, palettes, sounds, tuning.
  net/        # (later) transport adapters; sim stays identical client/server.
```

Enforce the boundaries with ESLint `no-restricted-imports`. `sim/**` may not import `three`, `react`, `render/**`, `ui/**` or `audio/**`. Add `madge --circular` to CI.

### Main loop (fixed timestep + interpolation)

Follow Glenn Fiedler's "Fix Your Timestep!". Real time accumulates, the sim steps in fixed `dt` chunks, and the renderer interpolates between the previous and current state with `alpha = accumulator / dt`.

```ts
const DT = 1 / 60; // sim tick
const MAX_FRAME = 0.25; // clamp to avoid spiral of death
let acc = 0,
  last = performance.now() / 1000;

function frame(nowMs: number) {
  const now = nowMs / 1000;
  acc += Math.min(now - last, MAX_FRAME);
  last = now;
  while (acc >= DT) {
    const cmds = gatherCommands(sim.tick); // player keyboard + bots + (later) network
    sim.step(cmds); // deterministic
    acc -= DT;
  }
  renderer.draw(sim.prevState, sim.currState, acc / DT);
  requestAnimationFrame(frame);
}
```

### Core types

```ts
// sim/types.ts
export type EntityId = number; // monotonically allocated, never reused in a match
export interface InputCommand {
  tick: number;
  entity: EntityId;
  throttle: number; // -1..1 (quantize to int8 for net)
  steer: number; // -1..1
  brake: boolean;
  handbrake: boolean;
  boost: boolean;
  jump: boolean;
}
export type SimEvent =
  | {
      t: "hit";
      a: EntityId;
      b: EntityId;
      dmg: number;
      impulse: number;
      crush: boolean;
      pos: Vec3;
    }
  | { t: "partDetached"; e: EntityId; part: PartId }
  | { t: "eliminated"; e: EntityId; by?: EntityId }
  | { t: "pickup"; e: EntityId; kind: PowerupKind };
```

### Entity model

Use a light ECS or plain structure-of-arrays, not a class hierarchy with render code inside it.

- **Components:** `Transform` (read from Rapier), `Vehicle`, `Health`, `Parts`, `Team/Name`, `AIBrain`, `Powerup`, `Prop`.
- **Libraries:** bitecs or miniplex are reasonable picks. I have not benchmarked them, so treat that as unverified. Hand-rolled maps are fine for fewer than 200 entities.
- **Render side:** keep a separate `Map<EntityId, Object3D>` built from snapshot diffs.

### Data-driven content

`data/trucks/default.json`, `data/arenas/junkyard.json`, `data/palettes/dusk.json`, `data/sfx.json` and `data/tuning.json` drive everything. Live-edit tuning through lil-gui in dev and write the results back to JSON by hand.

---

## File: docs/agent/01-rendering-pixel-art.md

### Decision: low-resolution real 3D

Each truck flips, rolls, compresses its suspension and sheds parts every frame, so a real 3D pipeline is needed. Use Three.js `WebGLRenderer` (the WebGPU path is optional later). The frame is built in this order:

1. **Scene pass.** Render into a `WebGLRenderTarget` sized to the low-res "art resolution" (default 480×270, which scales cleanly ×4 to 1920×1080). Use `NearestFilter`, no MSAA, a `DepthTexture`, and normals via MRT or a second pass.
2. **Outline + edge-highlight pass** at art resolution.
3. **Atmosphere pass.** Height fog, then fake god-rays, then a low-res bloom of emissives.
4. **Palette pass.** Colour grade through a LUT, quantise to the palette, and apply ordered (Bayer 4×4) dithering only in gradients.
5. **Upscale/blit.** Scale by an integer factor with nearest filtering. Apply the sub-pixel camera offset here, then letterbox any remainder.
6. **UI overlay.** Draw name tags, HP bars and damage numbers on a 480×270 2D canvas in a pixel font, upscaled with the same factor. Use `image-rendering: pixelated` on both canvases.

### Starting point: Three.js `RenderPixelatedPass`

The official addon `RenderPixelatedPass(pixelSize, scene, camera, options)` renders the scene at low resolution. It adds depth- and normal-based edge highlights (`depthEdgeStrength` defaults to 0.4, `normalEdgeStrength` to 0.3). The official example `webgl_postprocessing_pixel.html` pairs it with an orthographic camera and a pixel-snapping toggle.

- **Phase 1:** use it as-is.
- **Phase 2:** fork it into `render/passes/PixelScenePass.ts` for palette-coloured outlines, per-material ID masks, and an exposed depth/normal target for fog and god-rays.

A WebGPU `pixelationPass` node, which a Three.js PR added as a port of the same idea, is a later migration path, not a v1 dependency.

### Outline technique (t3ssel8r / David Holland method)

David Holland documents the t3ssel8r-style method:

- edge detection on the depth and normal textures;
- a kernel of only the up/down/left/right texels, so lines stay 1 px;
- depth drives silhouettes and normals drive edge highlights;
- convex edges are isolated with a cross product of neighbouring normals plus heuristics.

He also warns that "low poly models with clearly defined outer edges suit best". Shader parameters need tuning per scene, so test every new model in the arena.

Rules for the agent:

- Silhouette lines are the darkest palette colour, or one ramp step darker than the fill. Do not use pure black.
- Convex highlights are one ramp step lighter, only on surfaces facing the key light.
- Trucks get a 1 px silhouette against everything. Ground-to-ground creases get no line.

### Camera: orthographic 3/4, snapped, with a sub-pixel offset

- **Projection.** `OrthographicCamera` with pitch about 35–40° below horizontal and yaw about 45° (or 30° for a more frontal read). Both tunable in `data/camera.json`.
- **Why orthographic.** The Texel Splatting paper (arXiv 2603.14587) notes that orthographic pixel art works because "a world-space offset produces the same screen-space displacement regardless of depth". It quotes ProPixelizer: "pixel creep can only ever be solved for orthographic projections." A perspective camera would shimmer.
- **Snapping, per Holland.**
  1. Snap the camera to a view-aligned, texel-sized grid. This removes pixel creep but makes movement choppy.
  2. Shift the final image back in screen space by the snap error, which restores smooth movement.
  3. Render the low-res target 2 px larger on each side so the offset never reveals an edge.

```ts
// render/camera/snap.ts
const texel = (cam.top - cam.bottom) / ART_H; // world units per art pixel
const p = camRig.position.clone().applyQuaternion(invCamRot); // to camera space
const sx = Math.round(p.x / texel) * texel,
  sy = Math.round(p.y / texel) * texel;
const errX = (p.x - sx) / texel,
  errY = (p.y - sy) / texel; // in art pixels, |err| <= 0.5
cam.position.copy(new Vector3(sx, sy, p.z).applyQuaternion(camRot));
upscalePass.uniforms.uSubpixel.value.set(errX, errY);
```

- **Rotation.** Keep it fixed; snapping only handles translation.
- **Zoom on big hits.** Change the orthographic frustum size and re-derive `texel` every frame. A 0.15–0.3 s zoom pulse will shimmer briefly, which reads as impact energy. Never sit in a non-default zoom for long.
- **Screen shake.** Apply it as an extra offset in whole art pixels with a decaying amplitude, on top of the snapped camera.

### Lighting and materials (toon/stepped)

- Use a custom `MeshToonMaterial`, or an `onBeforeCompile` patch of `MeshLambertMaterial`, with a 3–4 step gradient map (nearest filtered).
- Give each material **highlight / mid / shadow** colours from the palette. This follows the Patreon guide "How to make a 3D Pixelart Game" by AtSaturn's Mind. It says "Camera Snapping -> The camera must snap to the texel grid to prevent pixel shimmer", and its author built shaders "to let me set Highlight, Midtone, and Shadow colors per material."
- Use one directional "dusk sun" with a 1024 shadow map, `shadow.radius = 0` and hard shadows. Holland smooths directional attenuation to avoid shadow flicker and adds normal noise to reduce shadow popping on flat surfaces.
- Add at most about 6 dynamic point/spot lights for lamps and fires. Emissive neon signs are unlit colours that feed bloom.

### Atmosphere recipe for the moody references

| Effect                 | Implementation                                                                                                                                                                                                                                                                                                                                             | Cost                   |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Height fog             | In the fog pass, reconstruct world Y from depth: `fog = smoothstep(fogTop, fogBottom, worldY) * distanceFactor`, tinted dusk                                                                                                                                                                                                                               | cheap                  |
| God-rays               | v1: additive instanced "light shaft" quads aligned to the light, depth-faded. v2: post-process raymarch sampling the shadow map across parallel planes (Holland/t3ssel8r method). Holland calls his raymarched version "still an expensive effect (~1.7ms on my 1060 laptop)"; his earlier instanced-plane version was "way too expensive" even at 640×360 | v1 cheap, v2 expensive |
| Bloom                  | `UnrealBloomPass` or a custom blur at art resolution, before palette quantisation                                                                                                                                                                                                                                                                          | cheap                  |
| Ash/embers             | `InstancedMesh` of 1–2 art-pixel quads with wind curl; embers emissive                                                                                                                                                                                                                                                                                     | cheap                  |
| Dust/smoke             | Instanced billboards, 3-step alpha via Bayer-threshold discard (no blending, no sorting)                                                                                                                                                                                                                                                                   | cheap                  |
| Tire tracks            | Ring buffer of ~2,000 decal quads, fading in 3 dithered steps                                                                                                                                                                                                                                                                                              | cheap                  |
| See-through silhouette | Re-render occluded trucks with `depthFunc = GreaterDepth`, flat team colour, 50% dither                                                                                                                                                                                                                                                                    | ≤8 meshes              |

### Palette strategy

- **Pipeline.** Grade in linear space, look up a 32³ 3D LUT (generated offline by mapping every RGB to the nearest palette colour in OKLab), and add a Bayer threshold before the lookup so gradients dither between the two nearest entries.
- **References.** Maxime Heckel's article on dithering and retro shading walks through Bayer-matrix ordered dithering plus palette quantisation in Three.js. `pixelizer.js` (palette quantisation, optional Bayer, a Three.js pass) and `niccolofanton/dithering-shader` (a 4×4 Bayer post pass for R3F) are implementations to read, not depend on.
- **Dither restraint.** Dither only skies, fog and smoke. Use `uDitherStrength` around 0.3 by default and 0 on UI. Full-scene dithering looks noisy at 480×270.
- **Palette source.** Use Lospec. **Endesga 32** runs from `#181425` (near black) through rusts (`#be4a2f`, `#733e39`) to cyan `#2ce8f5` and hot pink `#ff0044`. For v1, build a custom 28-colour **"Dusk Junkyard"** palette from it:
  - keep the rust/brown ramp;
  - keep the blue-greys `#262b44`, `#3a4466`, `#5a6988`;
  - keep one cyan ramp for neon and headlights;
  - keep `#f77622`, `#feae34`, `#fee761` for fire and sunset;
  - drop the greens except `#265c42` and `#193c3e`.
    Store it as `data/palettes/dusk.json` with named ramps.
- **Theme.** Recommend a **rusted dusk junkyard ("Welcome to Phoenix" arena)** over neon cyber. It matches reference (a), hides low-poly asset seams in fog, and justifies warm sodium lamps with a single neon sign as an accent. Neon cyber can be a later LUT swap, which is nearly free.

**Shimmer checklist.**

- Use integer upscale only (×3 or ×4).
- No mipmaps or anisotropy. Textures use `NearestFilter` at no more than about 1 texel per art pixel.
- Keep particles and decals on whole art pixels.
- `setPixelRatio(1)` applies to the low-res target only. The output canvas uses device pixels.

---

## File: docs/agent/02-physics-vehicle.md

### Decision: Rapier over cannon-es

| Criterion   | Rapier (`@dimforge/rapier3d-compat`)                                                                                     | cannon-es `RaycastVehicle`                                                                      |
| ----------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| Vehicle     | `DynamicRayCastVehicleController` via `world.createVehicleController(chassis)`                                           | Bullet-style raycast wheels                                                                     |
| Determinism | Docs: the WASM/JS version "is fully cross-platform deterministic" given identical initial conditions and insertion order | no documented guarantee (unverified)                                                            |
| Snapshots   | `world.takeSnapshot(): Uint8Array`, static `World.restoreSnapshot(bytes)` returns a new world                            | none built in                                                                                   |
| Events      | collision + contact-force events with per-collider threshold                                                             | collide events                                                                                  |
| Trimesh     | full support                                                                                                             | a cannon-es demo notes trimeshes "only generate contacts against spheres and planes, not boxes" |

**Choose Rapier.** cannon-es is easier to read, and its RC-car demo (icurtis1/raycast-vehicle) shows good arcade feel. Determinism and snapshots are what matter for the multiplayer future, and Rapier documents both.

### Setup (verified API)

```ts
import RAPIER from "@dimforge/rapier3d-compat"; // compat embeds WASM as base64
await RAPIER.init();
const world = new RAPIER.World({ x: 0, y: -9.81 * GRAVITY_SCALE, z: 0 });
world.timestep = 1 / 60;

const chassisBody = world.createRigidBody(
  RAPIER.RigidBodyDesc.dynamic()
    .setTranslation(x, y, z)
    .setCcdEnabled(true)
    .setAdditionalMass(0) /* tune via collider density */
);
const chassisCol = world.createCollider(
  RAPIER.ColliderDesc.cuboid(1.1, 0.45, 1.9)
    .setDensity(220)
    .setTranslation(0, 0.35, 0) // body sits high; COM is lowered separately
    .setActiveEvents(
      RAPIER.ActiveEvents.COLLISION_EVENTS |
        RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS
    )
    .setContactForceEventThreshold(5000),
  chassisBody
);

const v = world.createVehicleController(chassisBody);
v.indexUpAxis = 1;
v.setIndexForwardAxis = 2; // NOTE: upstream setter is literally named `setIndexForwardAxis`
for (const w of truck.wheels) {
  v.addWheel(
    w.pos,
    { x: 0, y: -1, z: 0 },
    { x: -1, y: 0, z: 0 },
    w.restLength,
    w.radius
  );
}
// per tick, after applying commands:
v.updateVehicle(world.timestep);
world.step(eventQueue);
```

The TypeDoc confirms these per-wheel setters, all `(i, value)`:

- `setWheelSteering`, `setWheelEngineForce`, `setWheelBrake`
- `setWheelSuspensionStiffness`, `setWheelSuspensionCompression`, `setWheelSuspensionRelaxation`, `setWheelSuspensionRestLength`
- `setWheelMaxSuspensionTravel`, `setWheelMaxSuspensionForce`
- `setWheelFrictionSlip`, `setWheelSideFrictionStiffness`

The confirmed getters include `wheelIsInContact`, `wheelSuspensionLength`, `wheelContactPoint`, `wheelSideImpulse`, `wheelGroundObject` and `currentVehicleSpeed()`.

Snyk's package listing for `@dimforge/rapier3d-compat` shows the latest version as 0.21.0, published 25 Sep 2026; 0.20.0 came out on 8 Aug 2026, and there are 129 versions in total. **Pin 0.21.0 exactly**, because determinism only holds for the same Rapier version.

### Monster truck starting tuning (all values are starting points to tune in lil-gui)

| Parameter                           | Start                                             |
| ----------------------------------- | ------------------------------------------------- |
| Chassis half-extents                | 1.1 × 0.45 × 1.9 m                                |
| Wheel radius                        | 0.8 m                                             |
| Suspension rest length / max travel | 0.7 m / 0.6 m (long travel = big bounce)          |
| Stiffness                           | 25–35 (soft)                                      |
| Compression / relaxation damping    | 2.5 / 3.5 (underdamped, settles)                  |
| Friction slip                       | 2.5 rear, 3.0 front                               |
| Side friction stiffness             | 0.8 (handbrake: 0.35, for drift)                  |
| Engine force                        | 9 000 N per rear wheel, ×1.6 with boost           |
| Max steer                           | 0.55 rad, rate-limited 3 rad/s, −40% above 20 m/s |
| Gravity scale                       | 1.6× (weighty arcs, shorter hang time)            |

**Centre of mass.** Rapier sets COM from colliders. Lower it with a second small, heavy collider low in the chassis (density about 2000) or with `setAdditionalMassProperties`. A low COM plus a tall body gives dramatic tilt without constant rollovers.

### Arcade helpers (applied in `sim/vehicle/assists.ts` each tick)

- **Body tilt / visual squash.** Purely visual: the renderer reads suspension lengths and leans the body mesh 3–6° extra with a spring.
- **Air control.** When `!anyWheelInContact`, apply torque from steer/throttle (for example pitch ±4 000 N·m, yaw ±3 000 N·m). Add a weak auto-level torque toward upright (about 15% strength) so jumps land "mostly right".
- **Anti-flip / self-right.** Trigger when up·worldUp < 0.3 and speed < 2 m/s, both held for 1.5 s. Apply an upward impulse plus a corrective torque, or teleport-lift 1.5 m and reorient over 0.4 s. Also bind a manual "flip" key with a 3 s cooldown.
- **Downforce.** Apply `F = k·v²` (k about 4) when all wheels touch, to prevent skating at speed.
- **Jump** (optional powerup or ability). Upward impulse at COM of `mass × 6 m/s`, only when ≥3 wheels touch, with a cooldown.
- **Boost.** Multiply engine force, add a small forward impulse at the start, and drain a meter.

### Collision damage (impulse + angle)

Contact-force events fire when the summed force between two colliders exceeds `setContactForceEventThreshold`. They give `totalForceMagnitude`, `maxForceMagnitude` and `maxForceDirection`. For gameplay, compute damage from **relative velocity at the moment contact starts**: cache the pre-step velocities and handle `collision started` events. This is more stable than raw forces.

```ts
// sim/combat/damage.ts
function onTruckContact(att: Truck, def: Truck, n: Vec3 /* from att to def */) {
  const vRel = sub(att.vPre, def.vPre);
  const closing = dot(vRel, n); // m/s along normal
  if (closing < MIN_CLOSING /* 3 m/s */) return;
  const attFwd = att.forward; // attacker nose direction
  const angle = clamp(dot(attFwd, n), 0, 1); // 1 = head-on ram with the nose
  const defSide = 1 - Math.abs(dot(def.forward, n)); // 1 = T-bone into side
  let dmg =
    BASE *
    (closing - MIN_CLOSING) ** 1.3 *
    (0.5 + 0.5 * angle) *
    (1 + 0.5 * defSide);
  dmg *= att.massRatio(def) ** 0.5;
  const selfDmg = dmg * 0.25 * (1 - angle); // glancing or reversing hurts you too
  if (isCrush(att, def)) dmg *= CRUSH_MULT; // 2.5
  applyDamage(def, dmg, att);
  applyDamage(att, selfDmg, def);
}
```

**Crush-from-above detection.** It counts as a crush when all three hold:

1. the attacker's lowest wheel contact point or chassis bottom is above the defender's roof Y minus 0.2 m;
2. the attacker's pre-step vertical velocity is < −4 m/s;
3. the contact normal's |y| > 0.6, or `wheelGroundObject(i)` returns the defender's collider for at least one wheel. The wheel-on-roof case is the most reliable signal.

Award a "CRUSH!" event and add a 0.4 s invulnerability window per attacker–defender pair so one landing doesn't apply damage 10 times.

**Breakable parts.**

- `Parts` holds HP per bumper/door/hood/wheel. Damage goes to the part nearest the contact point in local space.
- At 0 HP a part becomes a separate rigid body: spawn it with the parent's velocity plus an impulse, put it in a debris collision group, and despawn it after 8 s.
- Losing a wheel calls `setWheelFrictionSlip(i, 0.3)` and `setWheelSuspensionStiffness(i, 5)`. The truck limps, and wheel indices stay stable.
- Smoke starts at 50% HP, black smoke at 25%, and fire with damage over time at 10%.

**Destructible props.**

- Junk cars are heavy dynamic bodies (`linearDamping 0.5`). Cap active debris at 40.
- "Crushable" cars swap to a flattened mesh, with half the collider height, when a truck crush is detected on them.
- Barrels and tires are light dynamic cylinders. Explosive barrels emit a radial impulse.
- Put static arena geometry in its own collision group. Use solver groups so debris barely pushes trucks.

**Cheap Verlet ragdolls.** Visual only (`render/fx/verlet.ts`), outside the sim so it stays deterministic. Stick figures with 6–10 points and constraints, launched on crashes, colliding with a ground plane only, despawned after 4 s.

**Debug.** `world.debugRender()` returns vertex/colour buffers to draw as `LineSegments`. Toggle with F2.

---

## File: docs/agent/03-bot-ai.md

### Principle

A bot is a function `(SimReadView, memory, rng) → InputCommand`. It runs inside `sim/` at the tick rate (or every 3rd tick, repeating the last command) and uses the seeded sim RNG only. The server can run bots exactly the same way. Bots never touch physics directly.

### Brain: a small utility-scored state machine

States are `SelectTarget → Charge → Ram → Recover → (Evade | Pickup | Unstick)`.

1. **Target selection** every 0.5 s. Score each enemy:
   `score = w1·(1/dist) + w2·(1 − hp%) + w3·(enemyIsAttackingMe) + w4·(targetIsHuman·aggressionBias) − w5·(pathBlocked)`.
   Keep the current target unless a new score is more than 25% better (hysteresis).
2. **Charge** uses Reynolds-style pursuit:
   - aim at `target.pos + target.vel · t_lead`, where `t_lead = dist / max(mySpeed, 8)`, clamped to 1.2 s;
   - `steer = clamp(signedAngle(myFwd, desiredDir) * K_STEER, -1, 1)`;
   - throttle 1; boost when aligned within 10° and dist < 25 m.
3. **Ram.** Within 6 m, commit: no steering changes greater than 0.2 per tick, handbrake off.
4. **Recover.** After an impact, reverse for 0.6 s with steer flipped, then re-select.
5. **Wall avoidance.** Cast 3 feeler rays (forward, ±30°, length `4 + speed·0.4`) against static geometry only and blend in a steer-away term. If a wall separates the bot from its target, path around through arena waypoints.
6. **Unstick.** Trigger when speed < 1 m/s for 1.5 s with throttle > 0.5, or when upside down. Reverse plus opposite steer for 1 s; if still stuck, use the self-right key.
7. **Height awareness.** The arena JSON lists "launch lanes" (ramp entry, exit, landing zone). If a target sits in a landing zone, an aggressive bot can take a launch lane to attempt a crush. Cheap, and it creates highlight moments.

### Difficulty knobs (`data/ai.json`)

| Knob                   | Easy | Normal    | Hard    |
| ---------------------- | ---- | --------- | ------- |
| Reaction delay (ticks) | 18   | 9         | 4       |
| Steer noise (±)        | 0.25 | 0.12      | 0.04    |
| Lead prediction        | off  | 0.6       | 1.0     |
| Boost usage            | rare | normal    | optimal |
| Human target bias      | 0.6  | 1.0       | 1.2     |
| Uses launch lanes      | no   | sometimes | yes     |

Reaction delay is a ring buffer of world observations, so bots react to the world as it was N ticks ago, which feels human. On Easy and Normal, a rubber-band rule allows no more than 2 bots to target the player at once.

### Tests

Run headless Vitest sims:

- a bot hits a static dummy within 10 s across 10 random seeds;
- it never stays stuck for more than 5 s on the arena;
- 8 bots for 3 simulated minutes produce a winner in ≥ 95% of seeds.

---

## File: docs/agent/04-multiplayer-ready.md

### Determinism contract

Rapier's JS determinism guide says the WASM build gives identical results across machines, browsers and OSes when the "same initial conditions" hold. That means bodies, colliders and joints are created the same way and added or removed in the same order, and every input value comes from cross-platform deterministic operations. It warns that "transcendental functions like Math.sin, Math.cos are not cross-platform determinism". (The phrasing is the doc's own.)

Rules:

1. `sim/` uses `sim/math/det.ts`: deterministic polynomial or table-based `sin/cos/atan2` for anything that feeds physics. `Math.sqrt` is IEEE-exact and acceptable. Rendering code may use `Math.*` freely.
2. The only RNG is a seeded PRNG (mulberry32 or sfc32) stored in sim state.
3. Never iterate a `Map`/`Set` whose insertion order could differ between peers. Sort by `EntityId` before applying commands.
4. Quantise inputs (int8 throttle and steer) **before** the sim consumes them, locally too, so client and server see identical values.
5. Spawns, despawns and powerups happen only on tick boundaries, in deterministic order.
6. Pin the Rapier version. A CI test runs 600 ticks with scripted inputs and compares the MD5 of `world.takeSnapshot()` against a stored golden hash (the method the Rapier guide describes). Rerun it in Chromium and Firefox through Playwright.

A Godot-Rapier issue found its prebuilt plugin binaries only locally deterministic. That finding is about Godot builds, not npm, but it is one more reason to keep the golden-hash test.

### Snapshot and serialisation

- `RAPIER.World.restoreSnapshot(bytes)` is **static and returns a new World**. Vehicle controllers live on the JS side and probably must be recreated against the restored chassis bodies. The docs don't confirm this, so test it in Phase 5.
- Game state (HP, parts, scores, timers, AI memory, RNG state) is serialised separately as versioned compact binary (a DataView writer), **not** JSON.
- Render snapshots carry `{tick, entities:[id, pos(f32×3), rot(quat int16×4), flags]}`.

### Netcode path (v2+)

1. **Server-authoritative with client prediction of your own truck only.** The server runs the same `sim/` in Node at 60 Hz and receives tick-stamped `InputCommand`s. Clients predict their own truck and reconcile on server snapshots by replaying unacked inputs. Remote trucks render 100 ms in the past via snapshot interpolation.
2. **Transport:**
   - **Colyseus:** a Node framework with authoritative rooms, matchmaking and schema state sync. The server mutates state, clients get binary delta patches, and clients cannot mutate state. Use schema state for lobby, scores and HP; send physics snapshots as custom binary messages.
   - **geckos.io:** "Real-time client/server communication over UDP using WebRTC and Node.js". Its org also publishes `@geckos.io/snapshot-interpolation`. Pick it if WebSocket head-of-line blocking hurts on lossy links.
   - **Recommendation:** start with Colyseus over WebSocket. It covers rooms, lobby and reconnect, and 8-player derby matches at about 20 Hz snapshots fit easily. Keep the transport behind `net/Transport.ts` so geckos can be swapped in.
3. **Rollback, optional later.** Rapier determinism plus snapshots makes GGPO-style rollback feasible for 2–4 players. Measure snapshot cost and controller recreation first; do not plan v1 around it.

**Build now (v1, single-player):**

- the `InputCommand` queue;
- `sim.step(cmds)` with no other inputs;
- `serializeGameState()` / `deserializeGameState()`;
- the golden-hash test;
- a dev "replay" feature that records the seed plus command log and replays it. This is the cheapest proof of multiplayer readiness and a great bug-repro tool.

---

## File: docs/agent/05-assets-audio.md

### License policy

Accept only CC0, MIT, or "royalty-free, no attribution" licences with a written licence file. CC-BY is allowed only if it is logged in `ASSETS.md` and credited in-game. Keep each pack's `License.txt` next to its files. Note the download date and licence version, as one audio guide recommends for Sonniss.

```md
| Asset | Source URL | Author | License | Downloaded | Modified? | Used in |
```

### 3D models (all low-poly; outlines work best on clear silhouettes)

| Need                              | Recommended free source                                                                                                                                                                                                                                                                                                                   | License    |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Monster truck (hero)              | Kenney **Toy Car Kit**: a monster truck model that another browser game project picked over Kenney Car Kit 3.1 for "the same textured style as Kenney's newer kits". Alternative: RGSDev "Free Low Poly Vehicles Pack" on OpenGameArt, which includes "1 Monster Truck (Bigfoot)" with separated wheels and colours separated by material | CC0 (both) |
| Junk cars, wheels, debris         | Kenney **Car Kit 3.1**: 45+ models including sedan, van, ambulance, "8 separate wheel models" and "debris for exploding vehicles"                                                                                                                                                                                                         | CC0        |
| More junk cars                    | Quaternius **Cars** pack (8 cars, FBX/GLB) and Quaternius cars on Poly Pizza                                                                                                                                                                                                                                                              | CC0        |
| Barrels, tents, flags, start arch | Kenney **Racing Kit**; Kenney **Starter-Kit-Racing** (Godot template whose models and sounds are CC0, including a skid sound by Landeplage)                                                                                                                                                                                               | CC0        |
| Misc props, signs, fences         | Poly Pizza (filter by CC0; the catalogue mixes CC0 and CC-BY, so check each model), Kenney, Quaternius                                                                                                                                                                                                                                    | per model  |
| Textures / PBR (sparingly)        | ambientCG (CC0)                                                                                                                                                                                                                                                                                                                           | CC0        |

**Build the arena yourself** (walls, ramps, arched bridges, red block walls) from Blender primitives or from data. That is faster than matching kits and gives clean silhouettes. Export GLB with vertex colours and re-colour to the palette at import (`PaletteRemap`). MagicaVoxel props are optional; their many small faces create noisy outlines.

### Pixel fonts and UI

Use Kenney's font and UI packs (CC0) first. Kenney's itch.io bundle page for "Kenney Game Assets 1" says it "contains over 20,000 game assets … sprites, audio files, fonts, 3D models" and that "all included game assets are public domain (Creative Commons Zero) licensed." The exact font files have **not been verified**, so check each licence before committing. Render with `ctx.imageSmoothingEnabled = false` on the 480×270 overlay at native pixel size (8 or 16 px) only.

### SFX

- **Sonniss GDC Game Audio Bundle.** gdc.sonniss.com gives away "7.47GB+ of high-quality sound effects" as 5 zip parts and states "No attribution is required and you can use them on an unlimited number of projects for the rest of your lifetime." According to gamineai.com, the licence is Version 2.0, effective 27 Aug 2026. Sonniss's own archive page (sonniss.com/gameaudiogdc) holds 8 earlier free collections going back to 2015, including GDC 2024 (9 parts, 23.5 GB). Do not resell the sounds as a library. Use it for metal crunch, glass, impacts and crowd.
- **ZzFX.** A tiny MIT-licensed JS synth with 20 parameters (`zzfx(...[...])`). Use it for UI blips, pickups and placeholder impacts in Phase 1, with no files.
- **sfxr/jsfxr** for retro bleeps; **Kenney audio packs** (CC0) for UI and impacts.

### Music

Use OpenGameArt filtered to CC0 plus itch.io free packs with explicit CC0. I could not verify specific tracks, so log each track's licence page in `ASSETS.md` before use. Two loops in v1: menu and battle.

### Audio architecture (Web Audio first; Howler optional)

- **Bus graph.** One AudioContext: `master → {music, sfx, engine, ui}`, each with gain, and a compressor on master because derby audio clips easily.
- **Engine.** Choose one of these:
  - (a) **Synth.** Firing frequency = `rpm/60 × cylinders/2` for a four-stroke. A V8 at 1000 rpm is about 66.7 Hz, as `rawcommit-dev/engine-sound-synth` documents. Build it from a sawtooth or pulse oscillator, a lowpass that opens with throttle, and noise for exhaust.
  - (b) **Recommended for quality.** Bake 4–6 seamless RPM loops, from that tool's export or a Sonniss engine recording. At runtime, crossfade the two nearest loops by rpm, pitch each by `rpm / loopRpm`, and blend on- and off-throttle sets. The tool's README describes exactly this; its licence is unverified, so check the repo first. The web.dev "Racer" case study similarly used accel, decel and idle loops.
  - **RPM is fake:** `rpm = idle + (|wheelSpeed| / maxSpeed) * (redline - idle)`, with a short "gear shift" dip every 30% band.
- **Crash layering.** On `hit`, choose layers by impulse tier: a low thump, a metal crunch (random ±3 semitones), glass/debris on heavy hits, and an announcer line (3 s cooldown) on "CRUSH!" or eliminations. Cap at 8 voices and steal the oldest.
- **Tyre squeal.** Looped noise or sample, with gain mapped from the summed `wheelSideImpulse`, gated by contact.
- **Adaptive music.** Base plus intensity stems. Intensity gain follows a "heat" value raised by hits near the player, decaying over 4 s. Low-pass duck during hitstop.
- **Autoplay.** Create or resume the AudioContext on the first key press. Browsers block autoplay, and ZzFX inherits the same limitations.

---

## File: docs/agent/06-game-design.md

### Core loop (v1)

Menu → (truck colour, bot count 3–7, difficulty) → 3-2-1 countdown → derby → elimination cam on each KO → last truck standing → results (KOs, crushes, damage dealt) → rematch.

### Modes (data-driven `data/modes/*.json`)

- **v1:** Last Truck Standing.
- **v1.1:** Timed Points (3 min: +10 per 100 damage, +50 per KO, +30 per crush, −25 on self-elimination), and Rounds (best of 3).

### Starting numbers (tune in playtests)

| Value                     | Start                                                                                                          |
| ------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Truck HP                  | 1000                                                                                                           |
| `BASE` damage coefficient | 6 (a 15 m/s head-on ram ≈ 6·12^1.3·1.0 ≈ 150 dmg)                                                              |
| Crush multiplier          | 2.5× (a good landing ≈ 300–400)                                                                                |
| Min closing speed         | 3 m/s                                                                                                          |
| Self-damage share         | 25% × (1 − angle)                                                                                              |
| Wall hit damage to self   | 0.15 × the formula above when > 12 m/s                                                                         |
| Low-HP states             | smoke 50%, black smoke 25%, fire 10% (−5 HP/s)                                                                 |
| Part HP                   | bumper 150, hood 120, doors 100, wheel 200                                                                     |
| Powerups                  | Boost refill, Repair (+250 HP, restores one part), Shield (50% dmg reduction, 5 s); spawn every 12 s at 4 pads |
| Match length target       | 2–4 min with 6 trucks                                                                                          |

Design intent: a skilled head-on ram does about 15% damage, a perfect crush about 35%, and 4–7 big hits take out a truck.

### Controls (keyboard only)

| Action                         | Keys                 |
| ------------------------------ | -------------------- |
| Throttle / reverse             | W/S or ↑/↓           |
| Steer                          | A/D or ←/→           |
| Handbrake (drift) / Boost      | Space / Shift        |
| Jump (if enabled) / flip-reset | E / R (3 s cooldown) |
| Pause                          | Esc                  |

Map keys through `KeyboardEvent.code` so the layout doesn't depend on the keyboard language, and keep the binding table in data.

### Camera behaviour

- **Base framing** follows the centroid of the player and their current threat/target, weighted 70/30. The frustum widens to fit both up to a maximum zoom-out, clamped to arena bounds.
- **Big hit** (≥120 dmg involving the player, or any crush):
  - zoom in 12% over 0.08 s, ease back over 0.4 s;
  - 2–4 art-pixel shake decaying over 0.3 s;
  - 50–90 ms hitstop with render interpolation `timeScale = 0.05`. Hitstop is **presentation-only**; the deterministic sim is never paused for one client.
- **Elimination cam:** 1.2 s slow-mo pan to the wreck. Single-player only; online it is local presentation.

### HUD (pixel font, 480×270 overlay)

- **Top-left:** segmented player HP bar (10 segments) plus part icons that turn red or grey.
- **Top-centre:** trucks remaining, or the timer.
- **Above trucks:** name tag plus mini HP bar, only when on screen and within 40 m. The player's own is hidden.
- **Damage numbers:** float up 12 art pixels over 0.6 s, coloured by tier; "CRUSH!" uses a big font.
- **Bottom-right:** boost meter.
- **Screen edges:** off-screen threat arrows.

**Juice:** sparks ∝ impulse, debris, landing dust rings, suspension squash, low-HP headlight flicker, announcer, crowd roar on crushes, slow-mo final KO.

---

## File: docs/agent/07-project-setup.md

### Template (bartstc/vite-ts-react-template): keep / remove

| Keep                                                       | Why                                                          |
| ---------------------------------------------------------- | ------------------------------------------------------------ |
| Vite, TS strict, pnpm, ESLint+Prettier+Husky, madge        | speed, boundary lint, cycle check                            |
| Vitest                                                     | headless sim tests (`node` environment, not jsdom)           |
| Playwright                                                 | boot smoke test, screenshots, cross-browser determinism hash |
| `CLAUDE.md`, `.claude/`, spec workflow, `specs/lessons.md` | agent discipline (rewrite for the game)                      |
| Zustand                                                    | UI-only state                                                |
| GitHub Actions, devcontainer                               | CI                                                           |

| Remove                                   | Notes                                                          |
| ---------------------------------------- | -------------------------------------------------------------- |
| Chakra UI                                | the pixel UI is custom CSS plus canvas                         |
| React Router                             | there are 3 screens; use a simple screen enum                  |
| React Query, MSW, Fastify demo `server/` | no REST. Later, recreate `server/` as the Colyseus game server |
| i18next, React Hook Form, XState         | not needed in v1 (round flow is a pure-TS FSM in `sim/`)       |
| Storybook                                | optional; not worth it for a game HUD                          |
| Snyk/Sonar                               | optional; keep only if the accounts exist                      |

The README warns that its building-blocks catalogue references React Query, Zustand and RHF patterns. **Delete the matching rule files in `.agents/skills/building-blocks/rules/`** so the agent stops generating code for removed libraries, then run `pnpm install && pnpm lint`.

### React shell + vanilla Three.js (not R3F)

- React owns only `<App>` → `<GameCanvas>` (a div ref) plus overlays. `GameCanvas` creates `new Game(container)` in `useEffect` and calls an idempotent `game.dispose()` on unmount, which also covers StrictMode double-mounting. The Game owns its own `requestAnimationFrame`.
- The Game publishes a **throttled** HUD snapshot (10 Hz) to Zustand via `useStore.setState`. Components select narrow slices.
- **Why not R3F.** The R3F docs' "Performance pitfalls" page says never `setState` inside `useFrame`; mutate refs and read stores with `getState()` instead. That discipline is workable, but this project needs a custom multi-pass low-res pipeline, a framework-free `sim/` that runs in Node, and one explicit fixed-step loop. Vanilla Three.js keeps those explicit, while R3F would mostly add indirection.

### Folder structure

```
/CLAUDE.md  /ASSETS.md  /docs/agent/*.md  /specs/  /e2e/
/public/assets/{models,audio,fonts,palettes}/<pack>/License.txt
/src/
  app/ (React root, screens, overlay components)
  game/Game.ts (wires sim+render+audio+input; owns loop)
  sim/ {world.ts, step.ts, vehicle/, combat/, ai/, modes/, math/det.ts, rng.ts, serialize.ts}
  render/ {Renderer.ts, passes/, camera/, fx/, materials/, loaders/}
  audio/ {AudioEngine.ts, engineSound.ts, sfx.ts, music.ts}
  input/ {keyboard.ts, bindings.ts}
  data/ {trucks/, arenas/, palettes/, modes/, ai.json, tuning.json}
  debug/ {gui.ts, stats.ts, rapierDebug.ts}
```

### Debug tooling (dev only, behind `import.meta.env.DEV`)

- **lil-gui** for vehicle, camera, palette and outline tuning. Three.js's own pixel example uses it for `normalEdgeStrength` and `depthEdgeStrength`.
- **stats.js** for FPS and frame time.
- **Hotkeys:** F2 Rapier debug lines, F3 pixel pipeline off, F4 free camera.
- **URL params:** `?seed=123&bots=7&replay=file`.

### Performance targets

- **Frame rate:** 60 fps on an integrated-GPU laptop at 1080p output with 8 trucks, 40 debris bodies and 300 particles.
- **Budgets:** sim step ≤ 4 ms; render ≤ 6 ms CPU with fewer than 250 draw calls (instance props, merge static arena meshes); at most about 1.5 ms per post pass at 480×270.
- **Allocations:** none in hot loops. Reuse scratch `Vector3`/`Quaternion` objects, as the R3F pitfalls page also recommends.

### Testing approach

- **Vitest (node):** damage tables, crush detection with synthetic contacts, bot behaviour seeds, serialise round-trip, golden determinism hash.
- **Playwright:**
  - the page boots with a non-blank canvas and no console errors;
  - a scripted 5 s keyboard drive stays at or above 50 fps headless (loose threshold);
  - screenshot diffs cover only the static menu, because gameplay frames are too nondeterministic for visual diffs.

---

## File: docs/agent/08-roadmap.md

Each phase ends with a playable build, screenshots or a short recording, and an updated `specs/lessons.md`.

**Phase 0 — Repo surgery (0.5 day)**

- Tasks: strip the template; add three, Rapier, lil-gui and stats; create the folders; write `CLAUDE.md` and `ASSETS.md`; add the boundary lint rule.
- Acceptance: `pnpm lint typecheck test build` pass, an empty canvas renders, and importing `three` inside `src/sim` fails lint.

**Phase 1 — Prototype: one truck, flat arena, pixel look, tyre tracks**

- Tasks:
  - fixed-step loop and a Rapier box-chassis vehicle with 4 raycast wheels;
  - keyboard → `InputCommand`;
  - orthographic 3/4 follow camera;
  - `RenderPixelatedPass` at 480×270 with ×4 upscale, snapping and sub-pixel offset;
  - tyre-track decals and a placeholder ZzFX engine hum.
- Acceptance: the truck drives, drifts with the handbrake and visibly bounces on a test ramp. A 10 s recording shows no pixel shimmer on static geometry, at a stable 60 fps, and the tracks fade.

**Phase 2 — Look development**

- Tasks:
  - forked scene pass (palette outlines, convex highlights) and toon materials;
  - Dusk Junkyard LUT with selective Bayer dithering;
  - height fog, fake god-ray shafts, ash particles, low-res bloom;
  - silhouette-through-walls;
  - import the Kenney/RGSDev monster truck and junk cars.
- Acceptance: a side-by-side screenshot with reference (a) reads as "dusk, rust, fog, glow"; a frame-sampling test finds only palette colours; an occluded truck shows a silhouette.

**Phase 3 — Combat core**

- Tasks: damage formula, crush detection, HP, breakable parts, smoke and fire states, elimination, sparks and debris, hitstop, shake, zoom, crash SFX layering.
- Acceptance: damage and crush unit tests pass; a ramp landing on a dummy registers CRUSH in ≥ 90% of 20 scripted attempts; detached parts become physics bodies.

**Phase 4 — Bots + match flow**

- Tasks: AI brain, difficulty data, countdown, last-truck-standing mode, HUD, results screen, powerups.
- Acceptance: 1 player + 5 Normal bots finish in 2–4 min on average over 10 runs; bots get unstuck within 3 s; the headless 8-bot sim produces a winner in ≥ 95% of seeds.

**Phase 5 — Multiplayer readiness hardening**

- Tasks: deterministic math module, seeded RNG audit, binary game-state serialisation, replay record/playback, golden-hash test in Chromium and Firefox, snapshot/restore test including vehicle-controller recreation.
- Acceptance: replaying a recorded 2-minute match reproduces the same winner and final hash, and the hash matches across browsers.

**Phase 6 — Audio + polish**

- Tasks: RPM-loop engine, squeal, announcer, adaptive music, settings (volume, rebinding), arena detail (bridges with arches, ramps, crushable cars), performance pass.
- Acceptance: the performance budgets are met, and a blind playtest note says it is "weighty and fun".

**Phase 7 (future) — Online**

- Tasks: Colyseus room in `server/` running `sim/` in Node, own-truck prediction, remote interpolation, lobby.
- Acceptance: 4 players at 100 ms simulated latency see no rubber-banding above 0.5 m in normal driving.

---

## File: docs/agent/09-tool-evaluations.md

### ply2d (danielwh2/ply2d): useful as reference, wrong as the core renderer

**What it is.** A "zero-WebGL 2.5D pixel-art engine (6.9 KiB gzip)", MIT-licensed. It renders sprite-stacked voxel volumes on a 2D canvas, with `.glb/.obj/.vox/.aseprite` importers, React and engine adapters, a coding-agent skill, and a quantised sub-pixel camera.

**Why not for this game.** Its README says to "use a 3D engine instead when":

- "You need perspective cameras or full free-look";
- you need "PBR reflections, dynamic shadow maps";
- "You already load Three.js".

Its benchmarks also show 1,000 uncached CPU-rendered cars blowing the 16.6 ms budget. Its 72-angle cache trades this away for "fixed lighting and 5-degree steps". Our trucks need free pitch and roll for flips and crush landings, plus dynamic shadows, fog and god-rays.

**Where it can help:** an optional spinning pixel truck on the title screen via `ply2d/react`, and studying its camera quantisation and depth-sorted FX code.

### Rendering approach comparison

| Approach                  | Flips/rolls          | Dynamic light/fog | Asset cost      | Verdict                    |
| ------------------------- | -------------------- | ----------------- | --------------- | -------------------------- |
| **Low-res 3D (Three.js)** | yes                  | yes               | low (free GLBs) | **Choose**                 |
| Sprite stacking (ply2d)   | poor (yaw only)      | baked/cel only    | medium          | Menus only                 |
| Pre-rendered sprites      | many angles × states | baked             | very high       | No                         |
| Voxels (MagicaVoxel)      | yes                  | yes               | medium          | Props only; noisy outlines |

### Similar 3D-pixel implementations to study

- **Baseline:** the Three.js pixel example; David Holland's "3D Pixel Art Rendering".
- **Ports:** `Robert-K/godot-3d-pixel-art`, `cjdum/godot-3d-pixel-art` and `bababuyyy/unity-isometric-pixel-pipeline`, which documents the snap-error-to-UV-offset flow. Port the logic, not the code.

### MengTo/Skills: what to take and how

**What it is.** An MIT-licensed library of agent skills (the README lists 177). Each is a folder with a `SKILL.md` playbook plus optional references, scripts and demos. For Claude Code, the README says to "reference the relevant skill from `CLAUDE.md`, copy it into a Claude skills setup, or open the `SKILL.md` directly". I read only the README, so the skill contents below are **unverified beyond their one-line descriptions**.

**Relevant to this project:**

- `game-development/`: `test-playable-web-games`, `optimize-threejs-games`, `create-game-vfx`, `build-game-audio-feedback`, `tune-enemy-ai`, `build-game-camera-controls`, `author-game-levels`, `design-action-combat`, `ship-web-games`.
- `workflow/`:
  - `workflow-progress-screenshots`: headless start, key-moment and result screenshots;
  - `workflow-score-to-target`: score out of 10 on an anchored rubric and iterate;
  - `workflow-ship-change`: screenshots, changelog, tests, own files only.
- `game-combat/fire-smoke-skill-vfx`: realistic ray-marched fire. Mine it for ember and smoke behaviour only.
- `codex/optimize-web-animations`: canvas and WebGL profiling.

**Skip:** the web-design, illustration and landing-page skills, and `3d-retina-resolution` (it contradicts low-res rendering).

**How to use them:**

1. Copy the chosen folders into `.claude/skills/`.
2. Read each `SKILL.md` and delete advice that conflicts with `CLAUDE.md` (high-DPI rendering, R3F).
3. Reference them by trigger in `CLAUDE.md`.
4. Use score-to-target for look development: palette adherence, shimmer, silhouette readability, mood and FPS, each out of 10, with a target of ≥ 8 each.

ply2d's own skill (`npx skills add danielwh2/ply2d`) is only worth installing if you use ply2d for menus.

---

## File: CLAUDE.md (repo root)

```md
# Monster Derby — Agent Rules

## Read first

docs/agent/00-overview-architecture.md, then the file for your task (01–09). Current phase: see docs/agent/08-roadmap.md.

## Commands

pnpm dev | pnpm typecheck | pnpm lint | pnpm test (vitest) | pnpm test:e2e (playwright) | pnpm madge:circular | pnpm build

## Invariants (never violate)

1. src/sim/** imports nothing from three, react, DOM, render/, ui/, audio/. Lint enforces this.
2. Sim advances ONLY via sim.step(commands) at fixed DT=1/60. No Date.now/performance.now/Math.random in sim.
3. No Math.sin/cos/atan2/pow in sim code that feeds physics; use sim/math/det.ts.
4. Players and bots produce the same InputCommand type. Bots never call physics APIs directly.
5. Iterate entities in ascending EntityId order in sim. Never depend on Map insertion order from external input.
6. React never runs per-frame. Game publishes HUD snapshot to Zustand at ≤10 Hz.
7. No allocations in per-frame hot paths (reuse scratch vectors).
8. Rendering at ART_W×ART_H (480×270) with integer upscale; camera is orthographic and snapped. Don't add MSAA, mipmaps, or linear filtering.
9. Every color on screen must come from the active palette (data/palettes/*.json).
10. Every new asset: CC0/MIT/royalty-free-no-attribution only, add a row to ASSETS.md, keep License.txt beside it.
11. Pin @dimforge/rapier3d-compat exact version; changing it requires regenerating the determinism golden hash.
12. Gameplay numbers live in src/data/*.json, not in code.

## Workflow

- Non-trivial feature → write a short spec in specs/ (goal, design, sequencing, acceptance) before coding.
- Small commits per task; each ends with typecheck+lint+test green.
- After visual changes: capture a screenshot (Playwright) and compare against the phase acceptance criteria.
- Append surprises and fixes to specs/lessons.md.
- When unsure about tuning values, expose them in lil-gui instead of guessing; report chosen values.

## Skills

- VFX: .claude/skills/create-game-vfx/SKILL.md (ignore any high-DPI/realistic rendering advice)
- QA: .claude/skills/test-playable-web-games/SKILL.md
- Look-dev iteration: .claude/skills/workflow-score-to-target/SKILL.md
```

Keep CLAUDE.md short and imperative, put long explanations in `docs/agent/*`, and give every rule a mechanical check (lint, test or script) wherever possible.

---

## Caveats

- **Rapier.** Snyk lists 0.21.0 (25 Sep 2026) as the latest `@dimforge/rapier3d-compat`; re-check before pinning. Vehicle-controller survival across `restoreSnapshot` is unverified. Confirm the odd `setIndexForwardAxis` setter name against the installed `.d.ts`.
- **Starting values.** All tuning and damage numbers come from design reasoning, not measurement. Expect most to change in Phase 3–4 playtests.
- **Assets.** The Kenney Toy Car Kit pick comes from a third-party project's PR; confirm the model is in the current pack. Music tracks, pixel-font files and `engine-sound-synth` export licences are unverified.
- **Other.** MengTo skill recommendations rest on README descriptions only. The ~1.7 ms god-ray figure is Holland's Godot measurement ("~1.7ms on my 1060 laptop") with no resolution given, not a Three.js benchmark.
