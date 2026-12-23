import { PaintBar } from "./PaintBar";
import styles from "./PowerBar.module.css";

const BOLT = [
  "0001110",
  "0011100",
  "0111000",
  "1111110",
  "0011100",
  "0011000",
  "0010000",
];

interface PowerBarProps {
  /** 0..1. Full when the power is ready or on. */
  meter: number;
}

/** The power bar under the nitro bar. It fills in the cooldown, and is yellow when the power is ready. */
export const PowerBar = ({ meter }: PowerBarProps) => (
  <PaintBar
    className={styles.bar}
    label="Power"
    value={meter * 100}
    max={100}
    share={meter}
    length={60}
    thickness={4}
    icon={BOLT}
    data-ready={meter >= 1}
  />
);
