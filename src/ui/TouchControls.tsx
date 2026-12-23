import { type PointerEvent, useEffect, useRef } from "react";

import touchData from "@/data/touch.json";

import { useTouchStore } from "./stores/touch-store";
import styles from "./TouchControls.module.css";
import { PORTRAIT_QUERY, useMediaQuery } from "./use-media-query";

const TRAVEL = touchData.steerTravelPixels;

/** The thumb can start anywhere in the area. The steer is the distance from that point. */
const SteerPad = () => {
  const knobRef = useRef<HTMLDivElement>(null);
  const pointerId = useRef<number | null>(null);
  const startX = useRef(0);

  // AIDEV-NOTE: The knob moves without a React render, because the pointer can move in each frame.
  const steerTo = (steer: number) => {
    useTouchStore.setState({ steer });
    if (!knobRef.current) return;
    knobRef.current.style.transform = `translateX(${steer * TRAVEL}px)`;
  };

  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== null) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointerId.current = event.pointerId;
    startX.current = event.clientX;
  };

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== pointerId.current) return;
    const share = (event.clientX - startX.current) / TRAVEL;
    steerTo(Math.max(-1, Math.min(1, share)));
  };

  const onEnd = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== pointerId.current) return;
    pointerId.current = null;
    steerTo(0);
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
      <div className={styles.track}>
        <div ref={knobRef} className={styles.knob} />
      </div>
    </div>
  );
};

interface HoldButtonProps {
  label: string;
  action: "brake" | "handbrake" | "boost";
}

/** Is on as long as the finger is down. */
const HoldButton = ({ label, action }: HoldButtonProps) => (
  <button
    type="button"
    tabIndex={-1}
    className={styles.button}
    data-action={action}
    onPointerDown={(event) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      useTouchStore.setState({ [action]: true });
    }}
    onPointerUp={() => useTouchStore.setState({ [action]: false })}
    onPointerCancel={() => useTouchStore.setState({ [action]: false })}
  >
    {label}
  </button>
);

interface PressButtonProps {
  label: string;
  action: "power" | "flip";
}

/** Acts one time for each touch. */
const PressButton = ({ label, action }: PressButtonProps) => (
  <button
    type="button"
    tabIndex={-1}
    className={styles.button}
    data-action={action}
    onPointerDown={() => useTouchStore.setState({ [action]: true })}
  >
    {label}
  </button>
);

interface TouchControlsProps {
  onPause: () => void;
}

/** The controls of a phone: the left thumb steers, and the right thumb has the buttons. The throttle is always on. */
export const TouchControls = ({ onPause }: TouchControlsProps) => {
  const portrait = useMediaQuery(PORTRAIT_QUERY);

  useEffect(function activateTouch() {
    useTouchStore.setState({ active: true });
    // The initial state also releases the buttons that a finger still holds.
    return () => useTouchStore.setState(useTouchStore.getInitialState());
  }, []);

  useEffect(
    function pauseInPortrait() {
      if (portrait) onPause();
    },
    [portrait, onPause]
  );

  return (
    <div
      className={styles.layer}
      onContextMenu={(event) => event.preventDefault()}
    >
      <button
        type="button"
        className={styles.pause}
        aria-label="Pause"
        onClick={onPause}
      >
        {"II"}
      </button>
      <SteerPad />
      <div className={styles.buttons}>
        <PressButton label="Flip" action="flip" />
        <HoldButton label="Drift" action="handbrake" />
        <PressButton label="Power" action="power" />
        <HoldButton label="Brake" action="brake" />
        <HoldButton label="Nitro" action="boost" />
      </div>
    </div>
  );
};
