import { type Tones } from "./mesh-builder";
import { dim, type Ramps } from "./paint-map";

/** Hornet: the share of `volt` for a yellow paint without neon light. */
export const YELLOW = 0.6;
/** Demolisher: the share of the light `acid` for a dark green paint. `demolisher.json` has the same value. */
const DEMOLISHER_GREEN = 0.27;
/** Nomad: the shares of `bone` for matte sand paint, canvas and dust. The ramp has only one step. */
const SAND = 0.48;
export const CANVAS = 0.42;
export const DUST = 0.18;
/** Nomad: the share of the lightest `brown` for the dark side of the sand paint. A darker `bone` is blue at night. */
export const SAND_DARK = 0.7;

/** The materials of the truck. The colors of the body are in the paint maps too. */
export const createTones = (ramps: Ramps, type: string) => {
  const {
    ink,
    navy,
    teal,
    chrome,
    cyan,
    volt,
    blue,
    blood,
    bone,
    hazard,
    brown,
    violet,
    acid,
  } = ramps;
  const thunder = type === "thunder";
  const frost = type === "frost";
  const mammoth = type === "mammoth";
  const hades = type === "hades";
  const hornet = type === "hornet";
  const bodies: Record<string, Tones> = {
    thunder: [blue[0], blue[1], blue[2]],
    frost: [blue[1], chrome[1], chrome[1]],
    mammoth: [brown[0], brown[1], brown[2]],
    hades: [ink[0], blood[0], blood[0]],
    junkburner: [teal[0], teal[1], teal[1]],
    nomad: [dim(brown[3], SAND_DARK), dim(bone[0], SAND), dim(bone[0], SAND)],
    hornet: [violet[0], dim(volt[0], YELLOW), dim(volt[1], YELLOW)],
    "v8-truck": [ink[0], ink[0], navy[0]],
    demolisher: [
      dim(acid[1], 0.16),
      dim(acid[1], 0.22),
      dim(acid[1], DEMOLISHER_GREEN),
    ],
    gladiator: [brown[0], brown[1], brown[1]],
  };
  return {
    body: bodies[type],
    frame: [ink[0], ink[0], hades ? brown[0] : hornet ? violet[0] : navy[0]],
    // Hades has copper in place of chrome, because the palettes of the arenas make chrome blue and violet.
    chrome: hades
      ? [brown[1], brown[2], brown[3]]
      : frost
        ? [blue[1], blue[2], chrome[1]]
        : hornet
          ? [ink[0], violet[0], violet[1]]
          : [navy[2], chrome[0], chrome[1]],
    lamp: thunder
      ? [volt[0], volt[1], volt[1]]
      : mammoth
        ? [hazard[0], hazard[1], hazard[1]]
        : hades
          ? [blood[1], blood[2], blood[3]]
          : frost
            ? [cyan[1], cyan[2], cyan[2]]
            : [blood[1], blood[2], blood[2]],
    glow: thunder
      ? [volt[0], volt[1], volt[1]]
      : frost
        ? [cyan[0], cyan[1], cyan[2]]
        : mammoth
          ? [brown[1], brown[2], brown[3]]
          : hades
            ? [hazard[0], hazard[1], volt[0]]
            : [hazard[0], hazard[1], hazard[1]],
    neon:
      thunder || frost
        ? [cyan[1], cyan[1], cyan[2]]
        : [hazard[0], hazard[0], hazard[1]],
    /** Mammoth: the tusks. */
    bone: [bone[0], bone[0], bone[0]],
    /** Frost: the mouth, the teeth, and the fin with its dark face, light face and edge. */
    mouth: [ink[0], navy[0], navy[0]],
    teeth: [chrome[1], chrome[1], chrome[1]],
    ice: [cyan[0], chrome[0], chrome[1]],
  } satisfies Record<string, Tones>;
};
export type TruckTones = ReturnType<typeof createTones>;
