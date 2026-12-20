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

/** Deterministic `base ^ exponent` for a positive base. The result for a base of 0 or less is 0. */
export const detPow = (base: number, exponent: number): number => {
  if (base <= 0) return 0;
  // base = m × 2^k, with m from 1 to 2. Multiplication by 2 is exact.
  let m = base;
  let k = 0;
  for (; m >= 2; m /= 2) k += 1;
  for (; m < 1; m *= 2) k -= 1;

  // ln(m) = 2 × atanh(t), with t from 0 to 1/3.
  const t = (m - 1) / (m + 1);
  const s = t * t;
  let sum = 0;
  for (let n = 19; n >= 1; n -= 2) sum = sum * s + 1 / n;
  const log = (2 * t * sum + k * Math.LN2) * exponent;

  // e^log = 2^whole × e^rest, with a small rest.
  const whole = Math.round(log / Math.LN2);
  const rest = log - whole * Math.LN2;
  let result = 1;
  for (let n = 12; n >= 1; n--) result = 1 + (result * rest) / n;
  for (let i = 0; i < whole; i++) result *= 2;
  for (let i = 0; i > whole; i--) result /= 2;
  return result;
};
