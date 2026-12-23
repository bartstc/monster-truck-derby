import { useState } from "react";

import matchData from "@/data/match.json";

import styles from "./MatchSetup.module.css";
import { useGarageStore } from "./stores/garage-store";
import { type Difficulty, useSetupStore } from "./stores/setup-store";

const MAX_BOTS = 7;
const TRUCK_NAMES = matchData.trucks.map((t) => t.name);
const ARENA_NAMES = matchData.arenas.map((a) => a.name);
const DIFFICULTIES: Difficulty[] = ["easy", "normal", "hard"];

interface TruckFile {
  engine: { topSpeed: number };
  body: { massKg: number };
}

// AIDEV-NOTE: A new truck type needs no code here. The file name is the id, and the power is the object with a cooldown.
const FILES = import.meta.glob<TruckFile>("/src/data/trucks/*.json", {
  eager: true,
  import: "default",
});

const hasCooldown = (value: unknown): value is { cooldownSeconds: number } =>
  typeof value === "object" && value !== null && "cooldownSeconds" in value;

/** The power is the object with a cooldown. `selfRight` also has one, but it is not a power. */
const powerCooldown = (truck: object): number => {
  const entry = Object.entries(truck).find(
    ([key, value]) => key !== "selfRight" && hasCooldown(value)
  );
  return hasCooldown(entry?.[1]) ? entry[1].cooldownSeconds : 0;
};

/** The stats of each type for the truck card. */
const STATS: Record<
  string,
  { topSpeed: number; massKg: number; cooldown: number }
> = Object.fromEntries(
  Object.entries(FILES).map(([path, truck]) => [
    path.slice(path.lastIndexOf("/") + 1, -".json".length),
    {
      topSpeed: truck.engine.topSpeed,
      massKg: truck.body.massKg,
      cooldown: powerCooldown(truck),
    },
  ])
);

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

/** Starts and stops the test of the truck in the garage. */
const TestButton = () => {
  const { testing, setTesting } = useGarageStore();
  return (
    <div className={styles.test}>
      <button
        type="button"
        aria-pressed={testing}
        className={styles.option}
        onClick={() => setTesting(!testing)}
      >
        {"Test"}
      </button>
      {testing && (
        <p className={styles.testKeys}>
          {"W/S drive · Shift nitro · E power · Esc end"}
        </p>
      )}
    </div>
  );
};

/** The choices for the next match, on the right side of the menu. */
export const MatchSetup = () => {
  const {
    bots,
    truckType,
    difficulty,
    arenaId,
    maxHp,
    setBots,
    setTruckType,
    setDifficulty,
    setArenaId,
    setMaxHp,
  } = useSetupStore();
  const truckName =
    matchData.trucks.find((t) => t.type === truckType)?.name ?? TRUCK_NAMES[0];
  const arenaName =
    matchData.arenas.find((a) => a.id === arenaId)?.name ?? ARENA_NAMES[0];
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
          <TestButton />
          <Choice
            label="Arena"
            values={ARENA_NAMES}
            value={arenaName}
            onChange={(name) => {
              const arena = matchData.arenas.find((a) => a.name === name);
              if (arena) setArenaId(arena.id);
            }}
          />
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
