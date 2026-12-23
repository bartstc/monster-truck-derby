import defaultTruck from "@/data/trucks/junkburner.json";

import { HealthBar } from "./HealthBar";
import styles from "./Hud.module.css";
import { Minimap } from "./Minimap";
import { NitroBar } from "./NitroBar";
import { PixelText } from "./PixelText";
import { PowerBar } from "./PowerBar";
import { Speedometer } from "./Speedometer";
import { useHudStore } from "./stores/hud-store";

const BANNER_SCALE = 14;
const STATUS_SCALE = 3;

export const Hud = () => {
  const hp = useHudStore((state) => state.hp);
  const maxHp = useHudStore((state) => state.maxHp);
  const banner = useHudStore((state) => state.banner);
  const boost = useHudStore((state) => state.boost);
  const speed = useHudStore((state) => state.speed);
  const shield = useHudStore((state) => state.shield);
  const power = useHudStore((state) => state.power);
  const powerMeter = useHudStore((state) => state.powerMeter);

  return (
    <div className={styles.layer}>
      <div className={styles.gauges}>
        {power && (
          <PixelText
            className={styles.power}
            text={power}
            scale={STATUS_SCALE}
          />
        )}
        {shield > 0 && (
          <PixelText
            className={styles.shield}
            text={`SHIELD ${shield}`}
            scale={STATUS_SCALE}
          />
        )}
        <HealthBar hp={hp} maxHp={maxHp} />
        <NitroBar meter={boost} />
        {powerMeter >= 0 && <PowerBar meter={powerMeter} />}
      </div>
      <Speedometer speed={speed} maxSpeed={defaultTruck.boost.topSpeed} />
      <Minimap />
      {banner && (
        <div className={styles.banner} role="status">
          <PixelText text={banner} scale={BANNER_SCALE} />
        </div>
      )}
    </div>
  );
};
