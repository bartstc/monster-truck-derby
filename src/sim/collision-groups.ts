const ARENA = 0x0001;
const TRUCK = 0x0002;
const LIGHT = 0x0004;

/** Rapier format: the membership is in the high 16 bits, the filter is in the low 16 bits. */
export const ARENA_GROUPS = (ARENA << 16) | 0xffff;
export const TRUCK_GROUPS = (TRUCK << 16) | ARENA | TRUCK | LIGHT;
/** The rays of the wheels go through light obstacles, so that a barrel does not throw a truck into the air. */
export const WHEEL_RAY_GROUPS = (TRUCK << 16) | ARENA | TRUCK;
export const LIGHT_GROUPS = (LIGHT << 16) | 0xffff;
/** For a collider that only adds mass. */
export const NO_CONTACT_GROUPS = 0;
