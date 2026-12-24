import { type ReactNode } from "react";

import { Button } from "./Button";
import styles from "./MainMenu.module.css";

interface MainMenuProps {
  onStart: () => void;
  children?: ReactNode;
}

export const MainMenu = ({ onStart, children }: MainMenuProps) => (
  <main className={styles.menu}>
    <h1 className={styles.title}>{"Monster Truck Derby"}</h1>
    <div className={styles.start}>
      <Button label="Start" scale={3} onClick={onStart} />
    </div>
    {children}
  </main>
);
