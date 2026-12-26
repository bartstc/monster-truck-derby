import { type ReactNode } from "react";

import { Button } from "./Button";
import styles from "./MainMenu.module.css";
import { useGarageStore } from "./stores/garage-store";
import { useOnlineStore } from "./stores/online-store";
import { TruckSwitch } from "./TruckSwitch";

interface MainMenuProps {
  onStart: () => void;
  /** Without it, the menu has no online mode. */
  onOnline?: () => void;
  children?: ReactNode;
}

export const MainMenu = ({ onStart, onOnline, children }: MainMenuProps) => {
  const setupOpen = useGarageStore((state) => state.page !== null);
  const onlineOpen = useOnlineStore((state) => state.open);
  const pageOpen = setupOpen || onlineOpen;

  return (
    <main className={styles.menu} data-page-open={pageOpen}>
      <h1 className={styles.title}>{"Monster Truck Derby"}</h1>
      {!pageOpen && (
        <>
          <div className={styles.truck}>
            <TruckSwitch />
          </div>
          <div className={styles.start}>
            {onOnline && <Button label="Online" onClick={onOnline} />}
            <Button label="Start" scale={3} onClick={onStart} />
          </div>
        </>
      )}
      {children}
    </main>
  );
};
