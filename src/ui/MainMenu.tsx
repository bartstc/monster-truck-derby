import { type ReactNode } from "react";

import styles from "./MainMenu.module.css";
import { useGarageStore } from "./stores/garage-store";
import { TruckSwitch } from "./TruckSwitch";

interface MainMenuProps {
  children?: ReactNode;
}

export const MainMenu = ({ children }: MainMenuProps) => {
  const pageOpen = useGarageStore((state) => state.page !== null);

  return (
    <main className={styles.menu} data-page-open={pageOpen}>
      <h1 className={styles.title}>{"Monster Truck Derby"}</h1>
      {!pageOpen && (
        <div className={styles.truck}>
          <TruckSwitch />
        </div>
      )}
      {children}
    </main>
  );
};
