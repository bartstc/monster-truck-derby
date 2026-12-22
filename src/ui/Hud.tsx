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
const COUNTER_SCALE = 4;

export const Hud = () => {
  const hp = useHudStore((state) => state.hp);
  const maxHp = useHudStore((state) => state.maxHp);
  const banner = useHudStore((state) => state.banner);
  const kos = useHudStore((state) => state.kos);
  const boost = useHudStore((state) => state.boost);
  const speed = useHudStore((state) => state.speed);
  const shield = useHudStore((state) => state.shield);
  const power = useHudStore((state) => state.power);
  const powerMeter = useHudStore((state) => state.powerMeter);

  return (
    <div className={styles.layer}>
      <HealthBar hp={hp} maxHp={maxHp} />
      <PixelText
        className={styles.counter}
        text={`KO ${kos}`}
        scale={COUNTER_SCALE}
      />
      {shield > 0 && (
        <PixelText
          className={styles.shield}
          text={`SHIELD ${shield}`}
          scale={COUNTER_SCALE}
        />
      )}
      {power && (
        <PixelText
          className={styles.power}
          text={power}
          scale={COUNTER_SCALE}
        />
      )}
      <NitroBar meter={boost} />
      {powerMeter >= 0 && <PowerBar meter={powerMeter} />}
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
