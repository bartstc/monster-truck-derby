import styles from "./HealthBar.module.css";

const SEGMENTS = 10;

interface HealthBarProps {
  hp: number;
  maxHp: number;
}

export const HealthBar = ({ hp, maxHp }: HealthBarProps) => {
  const filled = Math.ceil((hp / maxHp) * SEGMENTS);
  const low = hp <= maxHp * 0.25;

  return (
    <div
      className={styles.bar}
      role="meter"
      aria-label="HP"
      aria-valuemin={0}
      aria-valuemax={maxHp}
      aria-valuenow={Math.round(hp)}
      data-filled={filled}
    >
      {Array.from({ length: SEGMENTS }, (_, i) => (
        <span
          key={i}
          className={styles.segment}
          data-on={i < filled}
          data-low={low}
        />
      ))}
    </div>
  );
};
