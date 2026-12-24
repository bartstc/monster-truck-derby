import { type PointerEvent, type ReactNode, useEffect, useRef } from "react";

import touchData from "@/data/touch.json";

import { useHudStore } from "./stores/hud-store";
import { useTouchStore } from "./stores/touch-store";
import styles from "./TouchControls.module.css";
import { PORTRAIT_QUERY, useMediaQuery } from "./use-media-query";

const TRAVEL = touchData.steerTravelPixels;

/** The stick moves to the thumb, which can start anywhere in the area. Only the horizontal part steers. */
const Stick = () => {
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const pointerId = useRef<number | null>(null);
  const start = useRef({ x: 0, y: 0 });

  // AIDEV-NOTE: The stick moves without a React render, because the pointer can move in each frame.
  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    const base = baseRef.current;
    if (pointerId.current !== null || !base) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointerId.current = event.pointerId;
    start.current = { x: event.clientX, y: event.clientY };
    const box = base.getBoundingClientRect();
    const x = event.clientX - (box.left + box.right) / 2;
    const y = event.clientY - (box.top + box.bottom) / 2;
    base.style.translate = `${x}px ${y}px`;
  };

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== pointerId.current || !knobRef.current) return;
    const x = event.clientX - start.current.x;
    const y = event.clientY - start.current.y;
    // The knob stays in its circle.
    const share = TRAVEL / Math.max(TRAVEL, Math.hypot(x, y));
    knobRef.current.style.translate = `${x * share}px ${y * share}px`;
    useTouchStore.setState({ steer: Math.max(-1, Math.min(1, x / TRAVEL)) });
  };

  const onEnd = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== pointerId.current) return;
    pointerId.current = null;
    useTouchStore.setState({ steer: 0 });
    if (knobRef.current) knobRef.current.style.translate = "";
    if (baseRef.current) baseRef.current.style.translate = "";
  };

  return (
    <div
      className={styles.steer}
      role="group"
      aria-label="Steer"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onEnd}
      onPointerCancel={onEnd}
    >
      <div ref={baseRef} className={styles.stick}>
        <div ref={knobRef} className={styles.knob} />
      </div>
    </div>
  );
};

/** Each icon is a path on a grid of 12×12 pixels. */
const ICONS = {
  boost: "M6 0h1v2h1v1h1v2h1v4H9v2H3V9H2V6h1V4h1v1h1V2h1zM6 6H5v2H4v2h4V8H7V6z",
  power:
    "M6 0h4v1H9v1H8v1H7v1h3v1H9v1H8v1H7v1H6v1H5v1H4v2H3V9h1V7H2V6h1V4h1V2h1V1h1z",
  handbrake:
    "M2 1h2v3h1v3H4v3H3v1H1V9h1V6h1V4H2zM8 1h2v3h1v3h-1v3H9v1H7V9h1V6h1V4H8z",
  flip: "M3 2h5V0h1v1h1v1h1v1h-1v1H9v1H8V4H4v1H3v3H1V4h1V3h1zM9 5h2v4h-1v1H9v1H4v1H3v-1H2v-1H1V9h1V8h1V7h1v2h4V8h1z",
  pause: "M3 2h2v8H3zM7 2h2v8H7z",
  close:
    "M2 2h2v1h1v1h2V3h1V2h2v2H9v1H8v2h1v1h1v2H8V9H7V8H5v1H4v1H2V8h1V7h1V5H3V4H2z",
};

const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg
    className={styles.icon}
    viewBox="0 0 12 12"
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    <path fillRule="evenodd" d={ICONS[name]} />
  </svg>
);

interface HoldButtonProps {
  label: string;
  action: "gas" | "brake" | "handbrake" | "boost";
  className: string;
  children?: ReactNode;
}

/** Is on as long as a finger is on it. The thumb can slide from one button to the next. */
const HoldButton = ({
  label,
  action,
  className,
  children,
}: HoldButtonProps) => {
  const hold = (event: PointerEvent<HTMLButtonElement>, on: boolean) => {
    event.currentTarget.dataset.held = String(on);
    useTouchStore.setState({ [action]: on });
  };

  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      className={className}
      data-action={action}
      onPointerDown={(event) => {
        // A touch belongs to its first element. The release lets the next button get the pointer.
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
        hold(event, true);
      }}
      onPointerEnter={(event) => {
        if (event.buttons > 0) hold(event, true);
      }}
      onPointerLeave={(event) => hold(event, false)}
      onPointerUp={(event) => hold(event, false)}
      onPointerCancel={(event) => hold(event, false)}
    >
      {children}
    </button>
  );
};

interface PressButtonProps {
  label: string;
  action: "power" | "flip";
  /** The button glows. */
  ready?: boolean;
}

/** Acts one time for each touch. */
const PressButton = ({ label, action, ready = true }: PressButtonProps) => (
  <button
    type="button"
    tabIndex={-1}
    aria-label={label}
    className={styles.round}
    data-action={action}
    data-ready={ready}
    onPointerDown={() => useTouchStore.setState({ [action]: true })}
  >
    <Icon name={action} />
  </button>
);

interface TouchControlsProps {
  /** Pauses the match, or ends the test. A turn to portrait also calls it. */
  onExit: () => void;
  /** In the test of the garage, the HUD store has no truck. */
  testing?: boolean;
}

/** The controls of a phone: a stick for the left thumb, and two pedals with small buttons above for the right thumb. */
export const TouchControls = ({
  testing = false,
  onExit,
}: TouchControlsProps) => {
  const portrait = useMediaQuery(PORTRAIT_QUERY);
  const powerReady = useHudStore((state) => state.powerMeter >= 1);
  const flipped = useHudStore((state) => state.flipped);

  // A finger can still hold a button when the controls go away.
  useEffect(function releaseAtEnd() {
    return () => useTouchStore.setState(useTouchStore.getInitialState());
  }, []);

  useEffect(
    function exitInPortrait() {
      if (portrait) onExit();
    },
    [portrait, onExit]
  );

  return (
    <div
      className={styles.layer}
      onContextMenu={(event) => event.preventDefault()}
    >
      <button
        type="button"
        className={styles.exit}
        aria-label={testing ? "End test" : "Pause"}
        onClick={onExit}
      >
        <Icon name={testing ? "close" : "pause"} />
      </button>
      <Stick />
      <div className={styles.right}>
        <div className={styles.row}>
          {!testing && flipped && <PressButton label="Flip" action="flip" />}
          <PressButton
            label="Power"
            action="power"
            ready={testing || powerReady}
          />
          <HoldButton label="Drift" action="handbrake" className={styles.round}>
            <Icon name="handbrake" />
          </HoldButton>
          <HoldButton label="Nitro" action="boost" className={styles.round}>
            <Icon name="boost" />
          </HoldButton>
        </div>
        <div className={styles.row}>
          <HoldButton label="Brake" action="brake" className={styles.pedal} />
          <HoldButton label="Gas" action="gas" className={styles.pedal} />
        </div>
      </div>
    </div>
  );
};
