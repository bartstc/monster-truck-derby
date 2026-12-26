const TICKS_PER_MS = 60 / 1000;
/** With a larger difference, the clock jumps to the target. */
const JUMP_TICKS = 20;

export interface TickClockTuning {
  windowTicks: number;
  inputDelayTicks: number;
  marginTicks: number;
  clockSamples: number;
  maxClockSpeedChange: number;
}

/**
 * The tick that this browser shows. It runs early enough that the commands of the player come to the relay before their
 * tick closes. The relay sends back when it got each message, so the two clocks do not need the same time.
 */
export class TickClock {
  /** In ticks, with a fraction. */
  position = 0;
  private readonly samples: number[] = [];
  private lastSentMs = 0;
  private lastMs: number | null = null;

  constructor(private readonly tuning: TickClockTuning) {}

  /** `arrival`: the time of the relay in ticks, when the message from `sentMs` came. */
  sample(sentMs: number, arrival: number): void {
    if (sentMs === 0 || sentMs === this.lastSentMs) return;
    this.lastSentMs = sentMs;
    this.samples.push(arrival - sentMs * TICKS_PER_MS);
    if (this.samples.length > this.tuning.clockSamples) this.samples.shift();
  }

  advance(nowMs: number, confirmedTick: number): void {
    const elapsed = nowMs - (this.lastMs ?? nowMs);
    this.lastMs = nowMs;
    const { inputDelayTicks, marginTicks, windowTicks, maxClockSpeedChange } =
      this.tuning;
    let target = confirmedTick;
    if (this.samples.length > 0) {
      // The slowest message decides, so that the others are also early enough.
      target =
        nowMs * TICKS_PER_MS +
        Math.max(...this.samples) +
        marginTicks -
        inputDelayTicks;
    }
    const error = target - this.position;
    if (Math.abs(error) > JUMP_TICKS) this.position = target;
    else {
      const change = Math.max(
        -maxClockSpeedChange,
        Math.min(maxClockSpeedChange, error * 0.05)
      );
      this.position += elapsed * TICKS_PER_MS * (1 + change);
    }
    // Before the first tick of the match, the position is 0. After the window, the match waits for the relay.
    this.position = Math.max(
      confirmedTick,
      Math.min(confirmedTick + windowTicks, this.position)
    );
  }
}
