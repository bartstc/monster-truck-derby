import matchData from "@/data/match.json";

import { Button } from "./Button";
import { PixelText } from "./PixelText";
import { useSetupStore } from "./stores/setup-store";
import styles from "./TruckSwitch.module.css";

const { trucks } = matchData;

/** The name of the truck in the garage, with an arrow to the previous and to the next truck. */
export const TruckSwitch = () => {
  const { truckType, setTruckType } = useSetupStore();
  const index = Math.max(
    0,
    trucks.findIndex((t) => t.type === truckType)
  );
  const { name, power } = trucks[index];
  const move = (step: number) =>
    setTruckType(trucks[(index + step + trucks.length) % trucks.length].type);

  return (
    <div className={styles.switch} role="group" aria-label="Truck">
      <Button
        label="<"
        scale={3}
        aria-label="Previous truck"
        onClick={() => move(-1)}
      />
      <div className={styles.truck} aria-live="polite">
        <PixelText className={styles.name} text={name} scale={2} />
        <span>{power}</span>
      </div>
      <Button
        label=">"
        scale={3}
        aria-label="Next truck"
        onClick={() => move(1)}
      />
    </div>
  );
};
