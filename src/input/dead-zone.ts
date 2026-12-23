/** Removes the dead zone from an axis. The rest of the travel still gives the full range. */
export const withDeadZone = (value: number, deadZone: number): number => {
  const travel = Math.abs(value) - deadZone;
  return travel <= 0
    ? 0
    : Math.sign(value) * Math.min(1, travel / (1 - deadZone));
};
