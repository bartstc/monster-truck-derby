/** The time of the dash that the view shows. In ticks. */
const DASH_TICKS = 6;
/** The rear goes down and the front goes up by 8 degrees. It takes 0.15 s in total. */
const PITCH_RAD = (-8 * Math.PI) / 180;
const PITCH_IN_TICKS = 2;
const PITCH_TICKS = 9;

/**
 * The movement of the Hornet body in Sting, and the flags for the effects of the dash. It reads only the truck state.
 * AIDEV-NOTE: Only visual. The pitch must never go to the sim. `powerTicks` is the time of the damage bonus, and the
 * dash is its first part.
 */
export class HornetRig {
  /** In rad. A negative value lifts the front. */
  pitch = 0;
  dashing = false;
  /** True only in the frame where the dash starts. */
  launched = false;

  private startTick = -Infinity;

  constructor(private readonly bonusTicks: number) {}

  update(powerTicks: number, wreck: boolean, tick: number): void {
    const dashing = !wreck && powerTicks > this.bonusTicks - DASH_TICKS;
    this.launched = dashing && !this.dashing;
    this.dashing = dashing;
    if (this.launched) this.startTick = tick;
    const age = tick - this.startTick + 1;
    const share = Math.min(
      age / PITCH_IN_TICKS,
      1 - (age - PITCH_IN_TICKS) / (PITCH_TICKS - PITCH_IN_TICKS)
    );
    this.pitch = wreck ? 0 : PITCH_RAD * Math.max(0, share);
  }
}
