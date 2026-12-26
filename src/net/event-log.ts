import { type SimEvent } from "@/sim/types";

const keyOf = (event: Readonly<SimEvent>): string => {
  switch (event.t) {
    case "hit":
      return `hit ${Math.min(event.a, event.b)} ${Math.max(event.a, event.b)}`;
    case "powerHit":
      return `powerHit ${event.a} ${event.b} ${event.power}`;
    case "power":
      return `power ${event.e} ${event.power}`;
    case "trapHit":
      return `trapHit ${event.e} ${event.trap}`;
    case "explosion":
      // A barrel does not move much between two calculations of the same tick.
      return `explosion ${Math.round(event.pos.x / 4)} ${Math.round(event.pos.z / 4)}`;
    case "pickup":
      return `pickup ${event.e} ${event.kind}`;
    case "partDetached":
      return `partDetached ${event.e} ${event.part}`;
    default:
      return `${event.t} ${event.e}`;
  }
};

interface PlayedEvent {
  key: string;
  tick: number;
  /** The current calculation of the match has this event. */
  current: boolean;
}

/**
 * Finds the events that the player already saw. After a rollback, the same crash can occur some ticks earlier or later,
 * and it must not play again.
 */
export class EventLog {
  private played: PlayedEvent[] = [];

  constructor(private readonly toleranceTicks: number) {}

  /** The ticks after `tick` run again. */
  rollback(tick: number): void {
    for (const event of this.played) {
      if (event.tick > tick) event.current = false;
    }
  }

  /** True if the event is new, and the effects must play. */
  isNew(event: Readonly<SimEvent>, tick: number): boolean {
    const key = keyOf(event);
    const same = this.played.find(
      (p) =>
        !p.current &&
        p.key === key &&
        Math.abs(p.tick - tick) <= this.toleranceTicks
    );
    if (same) {
      same.current = true;
      same.tick = tick;
      return false;
    }
    this.played.push({ key, tick, current: true });
    return true;
  }

  /** No rollback goes before `tick`. */
  forget(tick: number): void {
    if (this.played.length === 0) return;
    this.played = this.played.filter(
      (p) => p.tick > tick - this.toleranceTicks
    );
  }
}
