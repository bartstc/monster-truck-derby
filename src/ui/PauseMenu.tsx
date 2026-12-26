import { type ReactNode, useEffect, useRef } from "react";

import { Button } from "./Button";
import styles from "./PauseMenu.module.css";

interface PauseMenuProps {
  onResume: () => void;
  onQuit: () => void;
  /** An online match has no restart, and it does not stop. */
  onRestart?: () => void;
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
      <h2 className={styles.title}>{onRestart ? "Pause" : "Menu"}</h2>
      <Button label="Resume" onClick={onResume} />
      {onRestart && <Button label="Restart" onClick={onRestart} />}
      {children}
      <Button label="Quit to garage" onClick={onQuit} />
    </div>
  );
};
