const HALF_PI = Math.PI / 2;
const TWO_PI = Math.PI * 2;

/** Deterministic sine: only operations that IEEE 754 defines exactly. The error is less than 1e-9. */
export const detSin = (rad: number): number => {
  let x = rad - TWO_PI * Math.round(rad / TWO_PI);
  if (x > HALF_PI) x = Math.PI - x;
  else if (x < -HALF_PI) x = -Math.PI - x;

  // Taylor series up to x^15, in Horner form.
  const s = x * x;
  let sum = 1 - s / 210;
  sum = 1 - (s / 156) * sum;
  sum = 1 - (s / 110) * sum;
  sum = 1 - (s / 72) * sum;
  sum = 1 - (s / 42) * sum;
  sum = 1 - (s / 20) * sum;
  sum = 1 - (s / 6) * sum;
  return x * sum;
};

export const detCos = (rad: number): number => detSin(rad + HALF_PI);
