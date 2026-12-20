import { PixelText } from "./PixelText";
import styles from "./Speedometer.module.css";

/** Smaller than the map (144 px). */
const SIZE = 112;
const CENTER = SIZE / 2;
const DIAL = CENTER - 8;
/** The dial goes from -135° to +135°, with 0° at the top. */
const SWEEP_RAD = (Math.PI * 3) / 4;
/** A major tick with a number each 40 km/h, and 4 minor ticks between them. */
const LABEL_KMH = 40;
const MINOR_PER_MAJOR = 4;
/** The red zone starts at this share of the dial. */
const RED_SHARE = 0.8;

interface SpeedometerProps {
  /** m/s, without a sign. */
  speed: number;
  /** m/s at the end of the dial. */
  maxSpeed: number;
}

const angleOf = (share: number): number => -SWEEP_RAD + share * SWEEP_RAD * 2;

const point = (share: number, radius: number): [number, number] => {
  const angle = angleOf(share);
  return [CENTER + Math.sin(angle) * radius, CENTER - Math.cos(angle) * radius];
};

const arc = (from: number, to: number, radius: number): string => {
  const [ax, ay] = point(from, radius);
  const [bx, by] = point(to, radius);
  const large = (to - from) * SWEEP_RAD * 2 > Math.PI ? 1 : 0;
  return `M ${ax} ${ay} A ${radius} ${radius} 0 ${large} 1 ${bx} ${by}`;
};

/** A retro dial with the speed of the truck, and a small display with the speed in km/h. */
export const Speedometer = ({ speed, maxSpeed }: SpeedometerProps) => {
  const maxKmh = maxSpeed * 3.6;
  const kmh = Math.round(speed * 3.6);
  const needleDeg = (angleOf(Math.min(1, speed / maxSpeed)) * 180) / Math.PI;
  const majors = Math.floor(maxKmh / LABEL_KMH);
  const ticks = [];
  for (let i = 0; i <= majors * MINOR_PER_MAJOR; i++) {
    const share = (i * LABEL_KMH) / MINOR_PER_MAJOR / maxKmh;
    const major = i % MINOR_PER_MAJOR === 0;
    const [ax, ay] = point(share, DIAL);
    const [bx, by] = point(share, DIAL - (major ? 7 : 3));
    ticks.push(
      <line
        key={`t${i}`}
        className={major ? styles.major : styles.minor}
        x1={ax}
        y1={ay}
        x2={bx}
        y2={by}
      />
    );
  }
  const labels = Array.from({ length: majors + 1 }, (_, i) => {
    const value = i * LABEL_KMH;
    const [x, y] = point(value / maxKmh, DIAL - 15);
    const width = String(value).length * 6 - 1;
    return (
      <PixelText
        key={value}
        className={styles.label}
        text={String(value)}
        scale={1}
        style={{ left: x - width / 2, top: y - 3.5 }}
      />
    );
  });

  return (
    <div
      className={styles.speedometer}
      role="meter"
      aria-label="Speed"
      aria-valuemin={0}
      aria-valuemax={Math.round(maxKmh)}
      aria-valuenow={kmh}
    >
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        <circle
          className={styles.bezel}
          cx={CENTER}
          cy={CENTER}
          r={CENTER - 2}
        />
        <circle
          className={styles.face}
          cx={CENTER}
          cy={CENTER}
          r={CENTER - 6}
        />
        <circle
          className={styles.inner}
          cx={CENTER}
          cy={CENTER}
          r={DIAL - 22}
        />
        <path className={styles.red} d={arc(RED_SHARE, 1, DIAL - 2)} />
        {ticks}
        <g transform={`rotate(${needleDeg} ${CENTER} ${CENTER})`}>
          <polygon
            className={styles.needle}
            points={`${CENTER - 2},${CENTER + 8} ${CENTER},${CENTER - DIAL + 4} ${CENTER + 2},${CENTER + 8}`}
          />
        </g>
        <circle className={styles.hub} cx={CENTER} cy={CENTER} r={6} />
        <circle className={styles.hubDot} cx={CENTER} cy={CENTER} r={2} />
      </svg>
      {labels}
      <div className={styles.display}>
        <PixelText className={styles.value} text={String(kmh)} scale={2} />
        <PixelText className={styles.unit} text="KM/H" scale={1} />
      </div>
    </div>
  );
};
