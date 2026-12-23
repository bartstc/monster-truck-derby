import styles from "./NitroBar.module.css";
import { PaintBar } from "./PaintBar";

const FLAME = [
  "0001000",
  "0011000",
  "0011010",
  "0111110",
  "1111111",
  "1110111",
  "0110110",
];

interface NitroBarProps {
  /** 0..1 */
  meter: number;
}

/** The nitro bar. An empty bar is red, so that it is easy to see. */
export const NitroBar = ({ meter }: NitroBarProps) => (
  <PaintBar
    className={styles.bar}
    label="Nitro"
    value={meter * 100}
    max={100}
    share={meter}
    length={60}
    thickness={4}
    icon={FLAME}
    data-empty={meter <= 0.01}
  />
);
