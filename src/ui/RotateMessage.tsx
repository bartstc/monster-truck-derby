import styles from "./RotateMessage.module.css";

/** Covers the page on a phone in portrait. The CSS shows it. */
export const RotateMessage = () => (
  <p className={styles.message}>{"Turn your phone to landscape"}</p>
);
