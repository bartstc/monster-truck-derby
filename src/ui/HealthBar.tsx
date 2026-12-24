import styles from "./HealthBar.module.css";
import { PaintBar } from "./PaintBar";

const SEGMENTS = 20;
/** In cells of the bar. */
const SEGMENT_LENGTH = 4;
const HEART = [
  "0110110",
  "1111111",
  "1111111",
  "1111111",
  "0111110",
  "0011100",
  "0001000",
];

interface HealthBarProps {
  hp: number;
  maxHp: number;
}

export const HealthBar = ({ hp, maxHp }: HealthBarProps) => {
  const filled = Math.ceil((hp / maxHp) * SEGMENTS);

  return (
    <PaintBar
      className={styles.bar}
      label="HP"
      value={hp}
      max={maxHp}
      share={filled / SEGMENTS}
      length={SEGMENTS * SEGMENT_LENGTH}
      thickness={13}
      icon={HEART}
      drips
      data-filled={filled}
      data-low={hp <= maxHp * 0.25}
    />
  );
};
