import { type Quat, type Vec3 } from "../types";

export const dot = (a: Readonly<Vec3>, b: Readonly<Vec3>): number =>
  a.x * b.x + a.y * b.y + a.z * b.z;

export const length = (v: Readonly<Vec3>): number => Math.sqrt(dot(v, v));

export const setDifference = (
  a: Readonly<Vec3>,
  b: Readonly<Vec3>,
  out: Vec3
): void => {
  out.x = a.x - b.x;
  out.y = a.y - b.y;
  out.z = a.z - b.z;
};

export const copyVec = (from: Readonly<Vec3>, out: Vec3): void => {
  out.x = from.x;
  out.y = from.y;
  out.z = from.z;
};

export const copyQuat = (from: Readonly<Quat>, out: Quat): void => {
  copyVec(from, out);
  out.w = from.w;
};

/** The +X axis of the rotation. With +Z forward, this is the left side of a truck. */
export const leftOf = (q: Readonly<Quat>, out: Vec3): void => {
  out.x = 1 - 2 * (q.y * q.y + q.z * q.z);
  out.y = 2 * (q.x * q.y + q.w * q.z);
  out.z = 2 * (q.x * q.z - q.w * q.y);
};

export const upOf = (q: Readonly<Quat>, out: Vec3): void => {
  out.x = 2 * (q.x * q.y - q.w * q.z);
  out.y = 1 - 2 * (q.x * q.x + q.z * q.z);
  out.z = 2 * (q.y * q.z + q.w * q.x);
};

export const forwardOf = (q: Readonly<Quat>, out: Vec3): void => {
  out.x = 2 * (q.x * q.z + q.w * q.y);
  out.y = 2 * (q.y * q.z - q.w * q.x);
  out.z = 1 - 2 * (q.x * q.x + q.y * q.y);
};
