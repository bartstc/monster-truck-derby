import combatData from "@/data/combat.json";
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
const WATCHING_SCALE = 6;
/** With nitro and the speed powerup. */
const DIAL_SPEED =
  defaultTruck.boost.topSpeed * (1 + combatData.powerups.speedShare);

export const Hud = () => {
  const hp = useHudStore((state) => state.hp);
  const maxHp = useHudStore((state) => state.maxHp);
  const banner = useHudStore((state) => state.banner);
  const boost = useHudStore((state) => state.boost);
  const speed = useHudStore((state) => state.speed);
  const shield = useHudStore((state) => state.shield);
  const speedBonus = useHudStore((state) => state.speedBonus);
  const power = useHudStore((state) => state.power);
  const powerMeter = useHudStore((state) => state.powerMeter);
  const watching = useHudStore((state) => state.watching);
  const notice = useHudStore((state) => state.notice);

  return (
    <div className={styles.layer}>
      <div className={styles.gauges}>
        {power && (
          <div className={styles.power} data-ready={power === "POWER READY"}>
            <PixelText text={power} scale={STATUS_SCALE} />
          </div>
        )}
        {shield > 0 && (
          <PixelText
            className={styles.shield}
            text={`SHIELD ${shield}`}
            scale={STATUS_SCALE}
          />
        )}
        {speedBonus > 0 && (
          <PixelText
            className={styles.speedBonus}
            text={`SPEED ${speedBonus}`}
            scale={STATUS_SCALE}
          />
        )}
        <div className={styles.bars}>
          <HealthBar hp={hp} maxHp={maxHp} />
          <div className={styles.meters}>
            <NitroBar meter={boost} />
            {powerMeter >= 0 && <PowerBar meter={powerMeter} />}
          </div>
        </div>
      </div>
      <Speedometer speed={speed} maxSpeed={DIAL_SPEED} />
      <Minimap />
      {watching && (
        <div className={styles.watching}>
          <PixelText text={watching} scale={WATCHING_SCALE} />
          <PixelText text="A/D SWITCH" scale={STATUS_SCALE} />
        </div>
      )}
      {notice && (
        <div className={styles.notice} role="status">
          <PixelText text={notice} scale={STATUS_SCALE} />
        </div>
      )}
      {banner && (
        <div className={styles.banner} role="status">
          <PixelText text={banner} scale={BANNER_SCALE} />
        </div>
      )}
    </div>
  );
};
