const ARENA = 0x0001;
const TRUCK = 0x0002;

/** Rapier format: the membership is in the high 16 bits, the filter is in the low 16 bits. */
export const ARENA_GROUPS = (ARENA << 16) | 0xffff;
export const TRUCK_GROUPS = (TRUCK << 16) | ARENA | TRUCK;
/** For a collider that only adds mass. */
export const NO_CONTACT_GROUPS = 0;
