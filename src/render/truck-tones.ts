import { type Tones } from "./mesh-builder";
import { dim, type Ramps } from "./paint-map";

/** Bunker: the shares of `chrome` for the concrete and for the dark steel. `bone` has brown shadows. */
export const CONCRETE = 0.6;
export const GUNMETAL = 0.2;
/** Hornet: the share of `volt` for a yellow paint without neon light. */
export const YELLOW = 0.6;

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
  } = ramps;
  const thunder = type === "thunder";
  const frost = type === "frost";
  const mammoth = type === "mammoth";
  const hades = type === "hades";
  const bunker = type === "bunker";
  const hornet = type === "hornet";
  const bodies: Record<string, Tones> = {
    thunder: [blue[0], blue[1], blue[2]],
    frost: [blue[1], chrome[1], chrome[1]],
    mammoth: [brown[0], brown[1], brown[2]],
    hades: [ink[0], blood[0], blood[0]],
    junkburner: [teal[0], teal[1], teal[1]],
    bunker: [ink[0], dim(chrome[0], CONCRETE), dim(chrome[0], CONCRETE)],
    hornet: [violet[0], dim(volt[0], YELLOW), dim(volt[1], YELLOW)],
  };
  return {
    body: bodies[type],
    frame: [ink[0], ink[0], hades ? brown[0] : hornet ? violet[0] : navy[0]],
    // Hades has copper in place of chrome, because the palettes of the arenas make chrome blue and violet.
    chrome: hades
      ? [brown[1], brown[2], brown[3]]
      : frost
        ? [blue[1], blue[2], chrome[1]]
        : bunker
          ? [navy[0], navy[1], chrome[0]]
          : hornet
            ? [ink[0], violet[0], violet[1]]
            : [navy[2], chrome[0], chrome[1]],
    lamp: thunder
      ? [volt[0], volt[1], volt[1]]
      : mammoth || bunker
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
