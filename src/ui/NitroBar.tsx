import styles from "./NitroBar.module.css";

interface NitroBarProps {
  /** 0..1 */
  meter: number;
}

/** The nitro bar. An empty bar has a different border, so that it is easy to see. */
export const NitroBar = ({ meter }: NitroBarProps) => (
  <div
    className={styles.bar}
    role="meter"
    aria-label="Nitro"
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.round(meter * 100)}
    data-empty={meter <= 0.01}
  >
    <span className={styles.fill} style={{ width: `${meter * 100}%` }} />
  </div>
);
