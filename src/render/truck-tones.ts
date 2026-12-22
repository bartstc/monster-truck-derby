import { type Tones } from "./mesh-builder";
import { type Ramps } from "./paint-map";

/** The materials of the truck. The colors of the body are in the paint maps too. */
export const createTones = (ramps: Ramps, type: string) => {
  const {
    violet,
    ink,
    navy,
    chrome,
    cyan,
    magenta,
    acid,
    volt,
    blue,
    blood,
    bone,
    teal,
    toxic,
    hazard,
    brown,
  } = ramps;
  const thunder = type === "thunder";
  const frost = type === "frost";
  const dracula = type === "dracula";
  const toxicType = type === "toxic";
  const mammoth = type === "mammoth";
  const hades = type === "hades";
  const bodies: Record<string, Tones> = {
    thunder: [blue[0], blue[1], blue[2]],
    frost: [blue[1], chrome[1], chrome[1]],
    dracula: [ink[0], ink[0], blood[0]],
    toxic: [teal[0], teal[1], teal[2]],
    mammoth: [brown[0], brown[1], brown[2]],
    hades: [ink[0], blood[0], blood[0]],
  };
  return {
    body: bodies[type] ?? [violet[1], violet[2], violet[3]],
    frame: [ink[0], ink[0], hades ? brown[0] : navy[0]],
    // Hades has copper in place of chrome, because the palettes of the arenas make chrome blue and violet.
    chrome: hades
      ? [brown[1], brown[2], brown[3]]
      : frost
        ? [blue[1], blue[2], chrome[1]]
        : [navy[2], chrome[0], chrome[1]],
    lamp: thunder
      ? [volt[0], volt[1], volt[1]]
      : toxicType || mammoth
        ? [hazard[0], hazard[1], hazard[1]]
        : dracula || hades
          ? [blood[1], blood[2], blood[3]]
          : [cyan[1], cyan[2], cyan[2]],
    glow: thunder
      ? [volt[0], volt[1], volt[1]]
      : frost
        ? [cyan[0], cyan[1], cyan[2]]
        : dracula
          ? [blood[0], blood[1], blood[2]]
          : toxicType
            ? [toxic[0], toxic[1], toxic[2]]
            : mammoth
              ? [brown[1], brown[2], brown[3]]
              : hades
                ? [hazard[0], hazard[1], volt[0]]
                : [acid[0], acid[1], acid[1]],
    neon: dracula
      ? [blood[1], blood[1], blood[2]]
      : toxicType
        ? [toxic[1], toxic[1], toxic[2]]
        : mammoth || hades
          ? [hazard[0], hazard[0], hazard[1]]
          : thunder || frost
            ? [cyan[1], cyan[1], cyan[2]]
            : [magenta[1], magenta[1], magenta[2]],
    /** Dracula: the fangs and the bone trim. Mammoth: the tusks. */
    bone: [bone[0], bone[0], bone[0]],
    /** Frost: the mouth, the teeth, and the fin with its dark face, light face and edge. */
    mouth: [ink[0], navy[0], navy[0]],
    teeth: [chrome[1], chrome[1], chrome[1]],
    ice: [cyan[0], chrome[0], chrome[1]],
  } satisfies Record<string, Tones>;
};
export type TruckTones = ReturnType<typeof createTones>;
