import { type ReactNode, useState } from "react";

import matchData from "@/data/match.json";

import { Button } from "./Button";
import styles from "./MatchSetup.module.css";
import { PixelText } from "./PixelText";
import { type SetupPage, useGarageStore } from "./stores/garage-store";
import {
  type Difficulty,
  useSetupStore,
  type Weather,
} from "./stores/setup-store";

const MAX_BOTS = 7;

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

/** The power and the stats of the selected truck, on its page. */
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

interface Option<T> {
  value: T;
  label: string;
}

interface OptionsProps<T> {
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
}

const Options = <T extends string | number>({
  options,
  value,
  onChange,
}: OptionsProps<T>) => (
  <div className={styles.options}>
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        autoFocus={option.value === value}
        aria-pressed={option.value === value}
        className={styles.option}
        onClick={() => onChange(option.value)}
      >
        <PixelText className={styles.value} text={option.label} scale={2} />
      </button>
    ))}
  </div>
);

const TRUCKS = matchData.trucks.map((t) => ({ value: t.type, label: t.name }));
const ARENAS = matchData.arenas.map((a) => ({ value: a.id, label: a.name }));
const WEATHERS: Option<Weather>[] = [
  { value: "sunny", label: "Sunny" },
  { value: "rain", label: "Rain" },
  { value: "night", label: "Night" },
];
const BOTS = Array.from({ length: MAX_BOTS }, (_, i) => ({
  value: i + 1,
  label: String(i + 1),
}));
const DIFFICULTIES: Option<Difficulty>[] = [
  { value: "easy", label: "Easy" },
  { value: "normal", label: "Normal" },
  { value: "hard", label: "Hard" },
];
const HP = matchData.hpChoices.map((hp) => ({ value: hp, label: String(hp) }));

const PAGES: { page: SetupPage; title: string }[] = [
  { page: "truck", title: "Truck" },
  { page: "arena", title: "Arena" },
  { page: "weather", title: "Weather" },
  { page: "bots", title: "Bots" },
  { page: "difficulty", title: "Difficulty" },
  { page: "hp", title: "HP" },
  { page: "sound", title: "Sound" },
];

const labelOf = <T,>(options: readonly Option<T>[], value: T): string =>
  options.find((option) => option.value === value)?.label ?? "";

interface MatchSetupProps {
  /** The page of the sound. */
  children?: ReactNode;
}

/** The choices for the next match, on the right side of the menu: a list, and one page for each choice. */
export const MatchSetup = ({ children }: MatchSetupProps) => {
  const setup = useSetupStore();
  const { page, setPage, testing, setTesting } = useGarageStore();
  /** The row of the last page gets the focus again. */
  const [lastPage, setLastPage] = useState<SetupPage | null>(null);

  if (page === null) {
    const values: Record<SetupPage, string> = {
      truck: labelOf(TRUCKS, setup.truckType),
      arena: labelOf(ARENAS, setup.arenaId),
      weather: labelOf(WEATHERS, setup.weather),
      bots: String(setup.bots),
      difficulty: labelOf(DIFFICULTIES, setup.difficulty),
      hp: String(setup.maxHp),
      sound: "",
    };
    return (
      <aside className={styles.list} aria-label="Match setup">
        {PAGES.map((row) => (
          <button
            key={row.page}
            type="button"
            autoFocus={row.page === lastPage}
            className={styles.row}
            onClick={() => {
              setLastPage(row.page);
              setPage(row.page);
            }}
          >
            <span>{row.title}</span>
            <PixelText
              className={styles.value}
              text={values[row.page] || ">"}
              scale={2}
            />
          </button>
        ))}
        <button
          type="button"
          aria-pressed={testing}
          className={styles.row}
          onClick={() => setTesting(!testing)}
        >
          <span>{testing ? "End test" : "Test the truck"}</span>
        </button>
        {testing && (
          <p className={styles.testKeys}>
            {
              "W/S drive · Shift nitro · E power · Right mouse drag turn · Esc end"
            }
          </p>
        )}
      </aside>
    );
  }

  /** One choice is sufficient, so the page closes after it. */
  const close =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setPage(null);
    };
  const pages: Record<SetupPage, ReactNode> = {
    // This page stays open, because it shows the power and the stats of each truck.
    truck: (
      <>
        <Options
          options={TRUCKS}
          value={setup.truckType}
          onChange={setup.setTruckType}
        />
        <TruckCard type={setup.truckType} />
      </>
    ),
    arena: (
      <Options
        options={ARENAS}
        value={setup.arenaId}
        onChange={close(setup.setArenaId)}
      />
    ),
    weather: (
      <Options
        options={WEATHERS}
        value={setup.weather}
        onChange={close(setup.setWeather)}
      />
    ),
    bots: (
      <Options
        options={BOTS}
        value={setup.bots}
        onChange={close(setup.setBots)}
      />
    ),
    difficulty: (
      <Options
        options={DIFFICULTIES}
        value={setup.difficulty}
        onChange={close(setup.setDifficulty)}
      />
    ),
    hp: (
      <Options
        options={HP}
        value={setup.maxHp}
        onChange={close(setup.setMaxHp)}
      />
    ),
    sound: children,
  };
  const title = PAGES.find((row) => row.page === page)?.title ?? "";

  return (
    <aside className={styles.page} aria-label="Match setup">
      <header className={styles.header}>
        <Button label="< Back" onClick={() => setPage(null)} />
        <h2 className={styles.title}>
          <PixelText className={styles.value} text={title} scale={2} />
        </h2>
      </header>
      <div className={styles.body}>{pages[page]}</div>
    </aside>
  );
};
