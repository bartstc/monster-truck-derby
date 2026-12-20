import nitro from "./NitroBar.module.css";
import styles from "./PowerBar.module.css";

interface PowerBarProps {
  /** 0..1. Full when the power is ready or on. */
  meter: number;
}

/** The power bar under the nitro bar. It fills in the cooldown. */
export const PowerBar = ({ meter }: PowerBarProps) => (
  <div
    className={`${nitro.bar} ${styles.bar}`}
    role="meter"
    aria-label="Power"
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.round(meter * 100)}
    data-ready={meter >= 1}
  >
    <span
      className={`${nitro.fill} ${styles.fill}`}
      style={{ width: `${meter * 100}%` }}
    />
  </div>
);
