/** Reports the turn of two fingers on the page. A finger that starts on a control does not count. */
export class TwoFingerTurn {
  private readonly points = new Map<number, { x: number; y: number }>();

  constructor(
    private readonly radPerPixel: number,
    private readonly onTurn: (rad: number) => void
  ) {
    window.addEventListener("pointerdown", this.onDown);
    window.addEventListener("pointermove", this.onMove);
    window.addEventListener("pointerup", this.onEnd);
    window.addEventListener("pointercancel", this.onEnd);
  }

  get active(): boolean {
    return this.points.size === 2;
  }

  dispose(): void {
    window.removeEventListener("pointerdown", this.onDown);
    window.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("pointerup", this.onEnd);
    window.removeEventListener("pointercancel", this.onEnd);
  }

  private readonly onDown = (event: PointerEvent): void => {
    if (event.pointerType !== "touch" || this.active) return;
    const { target } = event;
    if (target instanceof Element && target.closest("button, input")) return;
    this.points.set(event.pointerId, { x: event.clientX, y: event.clientY });
  };

  private readonly onMove = (event: PointerEvent): void => {
    const point = this.points.get(event.pointerId);
    if (!point) return;
    const before = this.angle();
    const deltaX = event.clientX - point.x;
    point.x = event.clientX;
    point.y = event.clientY;
    if (!this.active) return;
    // The shorter way around the circle.
    const turn = this.angle() - before;
    const twist = Math.atan2(Math.sin(turn), Math.cos(turn));
    // The truck follows the fingers: the camera looks from above, so a turn to the right on the screen is a negative yaw.
    // Each finger gives half of a drag to the side.
    this.onTurn((deltaX / 2) * this.radPerPixel - twist);
  };

  private readonly onEnd = (event: PointerEvent): void => {
    this.points.delete(event.pointerId);
  };

  private angle(): number {
    const [a, b] = this.points.values();
    return a && b ? Math.atan2(b.y - a.y, b.x - a.x) : 0;
  }
}
