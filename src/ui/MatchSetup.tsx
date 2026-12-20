import { useState } from "react";

import matchData from "@/data/match.json";

import styles from "./MatchSetup.module.css";
import { type Difficulty, useSetupStore } from "./stores/setup-store";

const MAX_BOTS = 7;
const DIFFICULTIES: Difficulty[] = ["easy", "normal", "hard"];

interface ChoiceProps<T> {
  label: string;
  values: readonly T[];
  value: T;
  onChange: (value: T) => void;
}

const Choice = <T extends string | number>({
  label,
  values,
  value,
  onChange,
}: ChoiceProps<T>) => (
  <fieldset className={styles.choice}>
    <legend>{label}</legend>
    {values.map((v) => (
      <button
        key={v}
        type="button"
        aria-pressed={v === value}
        className={styles.option}
        onClick={() => onChange(v)}
      >
        {String(v)}
      </button>
    ))}
  </fieldset>
);

/** The choices for the next match, on the right side of the menu. */
export const MatchSetup = () => {
  const { bots, difficulty, maxHp, setBots, setDifficulty, setMaxHp } =
    useSetupStore();
  const [open, setOpen] = useState(true);

  return (
    <aside className={styles.setup} aria-label="Match setup">
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? "Setup ×" : "Setup"}
      </button>
      {open && (
        <>
          <Choice
            label="Bots"
            values={Array.from({ length: MAX_BOTS }, (_, i) => i + 1)}
            value={bots}
            onChange={setBots}
          />
          <Choice
            label="Difficulty"
            values={DIFFICULTIES}
            value={difficulty}
            onChange={setDifficulty}
          />
          <Choice
            label="HP"
            values={matchData.hpChoices}
            value={maxHp}
            onChange={setMaxHp}
          />
        </>
      )}
    </aside>
  );
};
