import { useState } from "react";

import matchData from "@/data/match.json";
import defaultTruck from "@/data/trucks/default.json";
import draculaTruck from "@/data/trucks/dracula.json";
import frostTruck from "@/data/trucks/frost.json";
import mammothTruck from "@/data/trucks/mammoth.json";
import thunderTruck from "@/data/trucks/thunder.json";
import toxicTruck from "@/data/trucks/toxic.json";

import styles from "./MatchSetup.module.css";
import { type Difficulty, useSetupStore } from "./stores/setup-store";

const MAX_BOTS = 7;
const TRUCK_NAMES = matchData.trucks.map((t) => t.name);
const DIFFICULTIES: Difficulty[] = ["easy", "normal", "hard"];

/** The stats of each type for the truck card. */
const STATS: Record<
  string,
  { topSpeed: number; massKg: number; cooldown: number }
> = {
  thunder: stats(thunderTruck, thunderTruck.thunder.cooldownSeconds),
  default: stats(defaultTruck, defaultTruck.emp.cooldownSeconds),
  frost: stats(frostTruck, frostTruck.cryo.cooldownSeconds),
  dracula: stats(draculaTruck, draculaTruck.drain.cooldownSeconds),
  toxic: stats(toxicTruck, toxicTruck.toxic.cooldownSeconds),
  mammoth: stats(mammothTruck, mammothTruck.stampede.cooldownSeconds),
};

function stats(
  truck: { engine: { topSpeed: number }; body: { massKg: number } },
  cooldown: number
) {
  return {
    topSpeed: truck.engine.topSpeed,
    massKg: truck.body.massKg,
    cooldown,
  };
}

/** The power and the stats of the selected truck, under the setup. */
const TruckCard = ({ type }: { type: string }) => {
  const truck = matchData.trucks.find((t) => t.type === type);
  const values = STATS[type];
  if (!truck || !values) return null;
  return (
    <section className={styles.card} aria-label="Truck stats">
      <h2 className={styles.cardTitle}>{truck.power}</h2>
      <p className={styles.cardText}>{truck.powerText}</p>
      <dl className={styles.stats}>
        <dt>{"Cooldown"}</dt>
        <dd>
          {values.cooldown}
          {" s"}
        </dd>
        <dt>{"Top speed"}</dt>
        <dd>
          {Math.round(values.topSpeed * 3.6)}
          {" km/h"}
        </dd>
        <dt>{"Mass"}</dt>
        <dd>
          {(values.massKg / 1000).toFixed(1)}
          {" t"}
        </dd>
      </dl>
    </section>
  );
};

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
  const {
    bots,
    truckType,
    difficulty,
    maxHp,
    setBots,
    setTruckType,
    setDifficulty,
    setMaxHp,
  } = useSetupStore();
  const truckName =
    matchData.trucks.find((t) => t.type === truckType)?.name ?? TRUCK_NAMES[0];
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
            label="Truck"
            values={TRUCK_NAMES}
            value={truckName}
            onChange={(name) => {
              const truck = matchData.trucks.find((t) => t.name === name);
              if (truck) setTruckType(truck.type);
            }}
          />
          <TruckCard type={truckType} />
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
