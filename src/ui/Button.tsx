import { type ButtonHTMLAttributes } from "react";

import styles from "./Button.module.css";
import { PixelText } from "./PixelText";

interface ButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "children" | "className" | "type"
> {
  /** `PixelText` must have a glyph for each letter. */
  label: string;
  /** The size of one font pixel, in CSS pixels. */
  scale?: number;
}

/** The main button of the menus, with the pixel font. */
export const Button = ({ label, scale = 2, ...rest }: ButtonProps) => (
  <button {...rest} type="button" className={styles.button}>
    <PixelText className={styles.text} text={label} scale={scale} />
  </button>
);
