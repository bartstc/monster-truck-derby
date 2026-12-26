// The ten trucks. Engine: layout + rpm range + parameters (engine-core.js). Nitro: layer levels in dB (nitro-dsp.js); a missing layer is off.
const P = (
  exhaust,
  bark,
  sub,
  lope,
  blower,
  intake,
  crackle,
  dirt,
  open,
  size,
  x = {}
) => ({
  exhaust,
  bark,
  sub,
  lope,
  blower,
  intake,
  crackle,
  dirt,
  open,
  size,
  ...x,
});
const eng = (name, info, layout, rpm, p) => ({ name, info, layout, rpm, p }),
  nit = (name, info, pitch, drive, levels) => ({
    name,
    info,
    pitch,
    drive,
    levels,
  });
export const TODAY = {
  engine: eng(
    "In the game now",
    "The same V8 for every truck.",
    "v8cross",
    [850, 6000],
    P(1, 0.35, 0.4, 0.4, 0.12, 0.3, 0.3, 0.3, 0.5, 0.55)
  ),
  nitro: nit("In the game now", "The same fire for every truck.", -4, 18, {
    whoomp: -1,
    bang: -4,
    roar: 0,
    jet: -6,
    flutter: -6,
    rumble: -3,
    tail: -4,
  }),
};
export const TRUCKS = [
  {
    id: "thunder",
    name: "Thunder",
    bg: "#2459d6",
    ink: "#ffffff",
    key: "Transformer hum inside a deep V8",
    speed: 0.75,
    engines: [
      eng(
        "Charged big block",
        "Slow, deep V8 with an electric hum and sparks at idle.",
        "v8cross",
        [700, 4700],
        P(0.9, 0.3, 0.6, 0.2, 0.1, 0.2, 0.1, 0.3, 0.35, 0.75, { hum: 0.8 })
      ),
      eng(
        "Power station",
        "More hum and coil whine, less exhaust.",
        "v8cross",
        [650, 4300],
        P(0.65, 0.2, 0.7, 0.1, 0, 0.15, 0, 0.3, 0.25, 0.8, { hum: 1 })
      ),
    ],
    nitros: [
      nit(
        "Coil boost",
        "A snap, then a tearing electric push. No fire.",
        -2,
        6,
        { zap: 0, whoomp: -12, coil: 1, rumble: -10, tail: -14 }
      ),
      nit("Magnetic push", "Low pressure and coils, almost no fire.", -5, 6, {
        zap: -2,
        whoomp: -3,
        coil: -3,
        rumble: -1,
      }),
    ],
  },
  {
    id: "junkburner",
    name: "Junkburner",
    bg: "#2f8f86",
    ink: "#ffffff",
    key: "A limping V8 with a jet that wobbles behind it",
    speed: 0.95,
    engines: [
      eng(
        "Limping V8 and jet",
        "One dead cylinder, loose metal, and a turbine that lags.",
        "v8dead",
        [800, 5000],
        P(0.85, 0.6, 0.3, 0.8, 0, 0.2, 0.7, 0.45, 0.55, 0.45, {
          turbine: 0.65,
          rattle: 0.7,
        })
      ),
      eng(
        "Mostly jet",
        "The turbine leads. The V8 only coughs.",
        "v8dead",
        [800, 4600],
        P(0.5, 0.5, 0.25, 1, 0, 0.1, 0.5, 0.4, 0.5, 0.45, {
          turbine: 1,
          rattle: 0.5,
        })
      ),
      eng(
        "Mostly jet, no loose metal",
        "The same, without the bouncing steel.",
        "v8dead",
        [800, 4600],
        P(0.5, 0.5, 0.25, 1, 0, 0.1, 0.5, 0.4, 0.5, 0.45, { turbine: 1 })
      ),
    ],
    nitros: [
      nit("Bad fuel", "Coughs, stops, catches again. A chain shakes.", 0, 9, {
        bang: -14,
        cough: 0,
        surge: -1,
        chain: -5,
        tail: -9,
      }),
      nit("Turbine surge", "The jet pulls, but never steadily.", 0, 6, {
        whoomp: -10,
        surge: 1,
        cough: -8,
        chain: -7,
        tail: -7,
      }),
    ],
  },
  {
    id: "frost",
    name: "Frost",
    bg: "#c4e6f5",
    ink: "#0d2b3b",
    key: "A clean, even note with no burble",
    speed: 1,
    engines: [
      eng(
        "Cold straight-six",
        "Even and smooth, with a thin supercharger.",
        "i6",
        [900, 6400],
        P(0.7, 0.05, 0.25, 0, 0.3, 0.15, 0, 0.08, 0.4, 0.4, { howl: 0.55 })
      ),
      eng(
        "Glass shark",
        "Nearly a pure tone. Very controlled.",
        "i6",
        [950, 6800],
        P(0.45, 0, 0.2, 0, 0.2, 0.1, 0, 0.04, 0.3, 0.35, { howl: 0.95 })
      ),
      eng(
        "Mix on the six",
        "Halfway between Cold straight-six and the game now. Even beat.",
        "i6",
        [900, 6200],
        P(0.85, 0.2, 0.35, 0.2, 0.2, 0.25, 0.15, 0.2, 0.45, 0.5, { howl: 0.3 })
      ),
      eng(
        "Mix on the V8",
        "The same mix with the V8 beat of the game now.",
        "v8cross",
        [900, 6200],
        P(0.85, 0.2, 0.35, 0.2, 0.2, 0.25, 0.15, 0.2, 0.45, 0.5, { howl: 0.3 })
      ),
    ],
    nitros: [
      nit("Cryo jet", "Cold gas and a hollow wind. No fire.", 1, 2, {
        whip: -10,
        cold: -3,
        glide: 0,
        freeze: -4,
      }),
      nit("Silent rush", "Mostly wind. Ice ticks at the end.", -2, 2, {
        glide: 0,
        cold: -10,
        rumble: -9,
        freeze: -2,
      }),
    ],
  },
  {
    id: "mammoth",
    name: "Mammoth",
    bg: "#6b4021",
    ink: "#fff1dd",
    key: "An engine with a throat",
    speed: 0.6,
    engines: [
      eng(
        "Growling giant",
        "Very low and slow, shaped like an animal voice.",
        "v8cross",
        [480, 3300],
        P(1, 0.55, 0.6, 1, 0, 0.25, 0.1, 0.45, 0.4, 1, { growl: 1 })
      ),
      eng(
        "Woolly blower",
        "The same animal with a low supercharger.",
        "v8cross",
        [520, 3700],
        P(1, 0.6, 0.55, 0.85, 0.35, 0.3, 0.2, 0.5, 0.5, 1, { growl: 0.75 })
      ),
      eng(
        "Growling giant, soft shift",
        "The same, but a gear change does not cut the load.",
        "v8cross",
        [480, 3300],
        P(1, 0.55, 0.6, 1, 0, 0.25, 0, 0.45, 0.4, 1, { growl: 1, soft: 1 })
      ),
    ],
    nitros: [
      nit("Charge call", "A trunk blast, then bellow and stomps.", -3, 8, {
        trunk: 0,
        bellow: -2,
        stomp: -3,
        rumble: -5,
        roar: -10,
      }),
      nit("Deep breath", "No call. A long, throaty push.", -6, 7, {
        whoomp: -4,
        bellow: 0,
        rumble: -2,
        stomp: -9,
        tail: -12,
      }),
    ],
  },
  {
    id: "hades",
    name: "Hades",
    bg: "#e2531a",
    ink: "#1f0a05",
    key: "A furnace that roars even at idle",
    speed: 0.85,
    engines: [
      eng(
        "Furnace V8",
        "Fire noise never stops. The V8 beats inside it.",
        "v8cross",
        [750, 5000],
        P(0.5, 0.3, 0.35, 0.15, 0, 0.3, 0.2, 0.5, 0.3, 0.8, { fire: 0.9 })
      ),
      eng(
        "Pressure cooker",
        "Darker, more fire, heavy distortion.",
        "v8cross",
        [700, 4600],
        P(0.35, 0.3, 0.45, 0.1, 0, 0.2, 0.1, 0.8, 0.22, 0.9, { fire: 1 })
      ),
    ],
    nitros: [
      nit("Forge bellows", "Pumped heat with a hollow chimney howl.", -2, 8, {
        whoomp: -3,
        chimney: 0,
        bellows: -1,
        rumble: -8,
        tail: -14,
      }),
      nit("Open furnace door", "One steady howl. No beat.", -4, 10, {
        whoomp: 0,
        chimney: 0,
        roar: -10,
        rumble: -6,
      }),
    ],
  },
  {
    id: "nomad",
    name: "Nomad",
    bg: "#dcc08a",
    ink: "#2c2110",
    key: "A quiet, low engine and a turbo sneeze",
    speed: 0.8,
    engines: [
      eng(
        "Muffled turbo six",
        "Low, even and calm. A whistle, then psshh at lift.",
        "i6",
        [600, 3600],
        P(0.8, 0, 0.7, 0, 0, 0.05, 0, 0.12, 0.04, 0.8, {
          turbo: 0.95,
          clatter: 0.06,
        })
      ),
      eng(
        "Desert convoy",
        "A little more diesel and more turbo.",
        "i6",
        [600, 3200],
        P(0.9, 0.2, 0.6, 0.1, 0, 0.15, 0, 0.3, 0.18, 0.9, {
          turbo: 1,
          clatter: 0.25,
        })
      ),
    ],
    nitros: [
      nit(
        "Turbo and sand",
        "No bang. A climbing whistle, wind, blow-off.",
        -2,
        3,
        { spool: -7, sand: 0, rumble: -2, whistle: -20, vent: -1 }
      ),
      nit("Steel inside", "Deeper push, whistle hidden behind it.", -4, 5, {
        spool: -12,
        whoomp: -9,
        sand: -5,
        rumble: 0,
        roar: -7,
        vent: -3,
      }),
    ],
  },
  {
    id: "bully",
    name: "Bully",
    bg: "#b3131b",
    ink: "#ffffff",
    key: "Shaking idle and a screaming blower",
    speed: 0.9,
    engines: [
      eng(
        "Blown show-off",
        "The classic: lumpy idle, burble, loud blower.",
        "v8cross",
        [800, 6200],
        P(1, 0.5, 0.75, 1, 0.8, 0.5, 0.6, 0.4, 0.6, 0.8)
      ),
      eng(
        "Pure brute",
        "Less whine, more bark and distortion.",
        "v8cross",
        [750, 5800],
        P(1, 0.7, 0.9, 0.9, 0.5, 0.4, 0.8, 0.7, 0.55, 0.9)
      ),
    ],
    nitros: [
      nit("Eight flames", "Bang, flutter and blower scream.", -3, 14, {
        bang: 0,
        whoomp: -4,
        roar: -2,
        flutter: -2,
        scream: -8,
        rumble: -7,
        tail: -1,
      }),
      nit("In your face", "All fire, very distorted.", -4, 20, {
        bang: -1,
        whoomp: -2,
        roar: 0,
        flutter: -3,
        jet: -8,
        scream: -14,
        tail: -2,
      }),
    ],
  },
  {
    id: "hornet",
    name: "Hornet",
    bg: "#ffb800",
    ink: "#24103a",
    key: "The highest note of all, sharp and nervous",
    speed: 1.5,
    engines: [
      eng(
        "Flat-plane screamer",
        "Fast, high and even. Snaps up and down.",
        "v8flat",
        [1300, 9000],
        P(0.8, 0.3, 0.08, 0.05, 0, 0.5, 0.35, 0.25, 1, 0.08, { howl: 0.5 })
      ),
      eng(
        "Angry wasp",
        "Thinner, with more buzz.",
        "v8flat",
        [1500, 9600],
        P(0.7, 0.5, 0, 0.1, 0, 0.3, 0.5, 0.45, 1, 0, { howl: 0.75 })
      ),
    ],
    nitros: [
      nit("Wasp sting", "A zip, then buzz and thin jet.", 2, 4, {
        whip: 0,
        wasp: -1,
        jet: -6,
        bang: -12,
      }),
      nit("Needle jet", "Mostly jet. The buzz is only an edge.", 3, 3, {
        whip: -2,
        jet: 0,
        wasp: -9,
        whistle: -16,
      }),
    ],
  },
  {
    id: "demolisher",
    name: "Demolisher",
    bg: "#2f7d3a",
    ink: "#ffffff",
    key: "Diesel clatter and a hydraulic whine",
    speed: 0.6,
    engines: [
      eng(
        "Four-cylinder digger",
        "Slow chug, hard clatter, pump whine.",
        "i4",
        [650, 2600],
        P(1, 0.3, 0.45, 0.15, 0, 0.1, 0, 0.35, 0.3, 0.8, {
          clatter: 0.9,
          pump: 0.7,
        })
      ),
      eng(
        "Old crane",
        "More loose metal, less pump.",
        "i4",
        [600, 2300],
        P(1, 0.45, 0.5, 0.35, 0, 0.1, 0, 0.45, 0.35, 0.9, {
          clatter: 1,
          pump: 0.35,
          rattle: 0.35,
        })
      ),
      eng(
        "Old crane, calm idle",
        "The same with gas, but no metal and no pump at idle.",
        "i4",
        [600, 2300],
        P(1, 0.45, 0.5, 0.35, 0, 0.1, 0, 0.45, 0.35, 0.9, {
          clatter: 1,
          pump: 0.35,
          rattle: 0.35,
          calm: 1,
        })
      ),
      eng(
        "Growling wrecker",
        "A rough animal growl, a hard bark and little clatter.",
        "v6odd",
        [650, 3600],
        P(1, 0.9, 0.45, 0.6, 0, 0.3, 0.4, 0.85, 0.6, 0.85, {
          growl: 1,
          clatter: 0.2,
          calm: 1,
        })
      ),
    ],
    nitros: [
      nit("Air hammer", "Nine blows a second, then a valve.", 0, 7, {
        bang: -9,
        hammer: 0,
        rumble: -9,
        valve: -3,
      }),
      nit("Full hydraulics", "Slower and heavier, with a low push.", -4, 8, {
        whoomp: -7,
        hammer: -1,
        roar: -6,
        rumble: -5,
        valve: -4,
      }),
    ],
  },
  {
    id: "gladiator",
    name: "Gladiator",
    bg: "#9a4a24",
    ink: "#fff3e6",
    key: "A galloping, raspy six on short pipes",
    speed: 1.05,
    engines: [
      eng(
        "Odd-fire six",
        "Uneven gallop, dry and raspy. No blower.",
        "v6odd",
        [900, 5600],
        P(1, 1, 0, 0.3, 0, 0.75, 0.8, 0.3, 1, 0.05)
      ),
      eng(
        "Arena hot rod",
        "Lower and rougher, more distortion.",
        "v6odd",
        [800, 5200],
        P(1, 1, 0.08, 0.5, 0, 0.9, 1, 0.5, 1, 0.15)
      ),
    ],
    nitros: [
      nit("Six-pipe spit", "Six shots left and right, then a dry rasp.", 2, 6, {
        spit: 1,
        rasp: 0,
        tail: -6,
      }),
      nit("Torn flame", "The same rasp, rougher, with a little fire.", 0, 11, {
        spit: 0,
        rasp: 0,
        jet: -14,
        flutter: -14,
        tail: -4,
      }),
    ],
  },
];
// What the dev selected: [engine, nitro]. The garage bench starts with these versions.
export const PICKS = {
  thunder: ["Charged big block", "Coil boost"],
  junkburner: ["Mostly jet, no loose metal", "In the game now"],
  frost: ["Mix on the six", "Cryo jet"],
  mammoth: ["Growling giant, soft shift", "Deep breath"],
  hades: ["Furnace V8", "Forge bellows"],
  nomad: ["Desert convoy", "Steel inside"],
  bully: ["Pure brute", "Eight flames"],
  hornet: ["Flat-plane screamer", "Needle jet"],
  demolisher: ["Growling wrecker", "Full hydraulics"],
  gladiator: ["Odd-fire six", "Six-pipe spit"],
};
