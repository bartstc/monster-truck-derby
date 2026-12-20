/** Lit, opaque objects. They write the surface data for the outlines and the fog. */
export const SURFACE_LAYER = 0;
/** Objects without surface data: flames, smoke, rain, light. They draw after the outlines. */
export const EFFECT_LAYER = 1;
/** The flat copies of the trucks behind other objects. */
export const HIDDEN_LAYER = 2;

/** `renderOrder` in the surface layer. A truck covers its own flat copy. */
export const HIDDEN_ORDER = 1;
export const TRUCK_ORDER = 2;
