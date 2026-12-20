import { type ReactNode } from "react";

import styles from "./MainMenu.module.css";

interface MainMenuProps {
  onStart: () => void;
  children?: ReactNode;
}

export const MainMenu = ({ onStart, children }: MainMenuProps) => (
  <main className={styles.menu}>
    <h1 className={styles.title}>{"Monster Truck Derby"}</h1>
    <button type="button" className={styles.start} onClick={onStart}>
      {"Start"}
    </button>
    {children}
  </main>
);
