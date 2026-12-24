import { type PointerEvent, type ReactNode, useEffect, useRef } from "react";

import { PixelText } from "./PixelText";
import { useHudStore } from "./stores/hud-store";
import { useTouchStore } from "./stores/touch-store";
import styles from "./TouchControls.module.css";
import { PORTRAIT_QUERY, useMediaQuery } from "./use-media-query";

/** Each icon is a path on a grid of 12×12 pixels. */
const ICONS = {
  boost: "M6 0h1v2h1v1h1v2h1v4H9v2H3V9H2V6h1V4h1v1h1V2h1zM6 6H5v2H4v2h4V8H7V6z",
  power:
    "M6 0h4v1H9v1H8v1H7v1h3v1H9v1H8v1H7v1H6v1H5v1H4v2H3V9h1V7H2V6h1V4h1V2h1V1h1z",
  left: "M8 1h1v10H8v-1H7V9H6V8H5V7H4V5h1V4h1V3h1V2h1z",
  right: "M3 1h1v1h1v1h1v1h1v1h1v2H7v1H6v1H5v1H4v1H3z",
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

/** Two arrows on one control. A touch farther from the middle steers more, and the thumb can slide to the other side. */
const SteerArrows = () => {
  const pointerId = useRef<number | null>(null);

  // AIDEV-NOTE: This writes no React state, because the pointer can move in each frame.
  const steer = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== pointerId.current) return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const place = ((event.clientX - left) / width) * 2 - 1;
    event.currentTarget.dataset.side = place < 0 ? "left" : "right";
    useTouchStore.setState({ steerPlace: Math.max(-1, Math.min(1, place)) });
  };

  const end = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== pointerId.current) return;
    pointerId.current = null;
    delete event.currentTarget.dataset.side;
    useTouchStore.setState({ steerPlace: 0 });
  };

  return (
    <div
      className={styles.steer}
      role="group"
      aria-label="Steer"
      onPointerDown={(event) => {
        if (pointerId.current !== null) return;
        pointerId.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        steer(event);
      }}
      onPointerMove={steer}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div className={styles.arrow} data-arrow="left">
        <Icon name="left" />
      </div>
      <div className={styles.arrow} data-arrow="right">
        <Icon name="right" />
      </div>
    </div>
  );
};

interface HoldButtonProps {
  label: string;
  action: "gas" | "brake" | "boost";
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

/** The controls of a phone: the power and two arrows for the left thumb, and the nitro and two pedals for the right thumb. */
export const TouchControls = ({
  testing = false,
  onExit,
}: TouchControlsProps) => {
  const layerRef = useRef<HTMLDivElement>(null);
  const exitRef = useRef<HTMLButtonElement>(null);
  const portrait = useMediaQuery(PORTRAIT_QUERY);
  const powerReady = useHudStore((state) => state.powerMeter >= 1);
  const flipped = useHudStore((state) => state.flipped);

  // AIDEV-NOTE: iOS can zoom or show its text magnifier after two fast taps, also with `touch-action: none`. React adds
  // passive touch listeners, which cannot prevent it. The exit button needs its click, so it keeps the default.
  useEffect(function preventZoom() {
    const layer = layerRef.current;
    const prevent = (event: TouchEvent) => {
      const { target } = event;
      if (target instanceof Node && exitRef.current?.contains(target)) return;
      if (event.cancelable) event.preventDefault();
    };
    layer?.addEventListener("touchstart", prevent, { passive: false });
    return () => layer?.removeEventListener("touchstart", prevent);
  }, []);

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
      ref={layerRef}
      className={styles.layer}
      onContextMenu={(event) => event.preventDefault()}
    >
      <button
        ref={exitRef}
        type="button"
        className={styles.exit}
        aria-label={testing ? "End test" : "Pause"}
        onClick={onExit}
      >
        <Icon name={testing ? "close" : "pause"} />
      </button>
      {testing && (
        <PixelText
          className={styles.hint}
          text="Drag with two fingers to turn"
          scale={2}
        />
      )}
      <div className={styles.left}>
        <PressButton
          label="Power"
          action="power"
          ready={testing || powerReady}
        />
        <SteerArrows />
      </div>
      <div className={styles.right}>
        <div className={styles.row}>
          {!testing && flipped && <PressButton label="Flip" action="flip" />}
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
