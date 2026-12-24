import { type ReactNode, useEffect, useRef } from "react";

import { Button } from "./Button";
import styles from "./PauseMenu.module.css";

interface PauseMenuProps {
  onResume: () => void;
  onRestart: () => void;
  onQuit: () => void;
  /** The settings, between Restart and Quit. */
  children?: ReactNode;
}

export const PauseMenu = ({
  onResume,
  onRestart,
  onQuit,
  children,
}: PauseMenuProps) => {
  const menuRef = useRef<HTMLDivElement>(null);

  // AIDEV-NOTE: The panel gets the focus, not Resume. If the player holds Space (the handbrake), Space must not click.
  useEffect(function focusMenu() {
    menuRef.current?.focus();
  }, []);

  return (
    <div
      ref={menuRef}
      role="dialog"
      aria-label="Pause"
      tabIndex={-1}
      className={styles.menu}
    >
      <h2 className={styles.title}>{"Pause"}</h2>
      <Button label="Resume" onClick={onResume} />
      <Button label="Restart" onClick={onRestart} />
      {children}
      <Button label="Quit to garage" onClick={onQuit} />
    </div>
  );
};
