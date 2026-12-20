import styles from "./MainMenu.module.css";

interface MainMenuProps {
  onStart: () => void;
}

export const MainMenu = ({ onStart }: MainMenuProps) => (
  <main className={styles.menu}>
    <h1 className={styles.title}>{"Monster Truck Derby"}</h1>
    <button type="button" className={styles.start} onClick={onStart}>
      {"Start"}
    </button>
  </main>
);
