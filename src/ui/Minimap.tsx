import junkyard from "@/data/arenas/junkyard.json";
import parking from "@/data/arenas/parking.json";
import stadium from "@/data/arenas/stadium.json";

import styles from "./Minimap.module.css";
import { MAP_FIELDS, useMapStore } from "./stores/map-store";
import { useSetupStore } from "./stores/setup-store";

// AIDEV-NOTE: One scale fits both arenas: the Junkyard half diagonal is 70.7 m, and the Stadium radius is 70 m. A bigger arena needs a scale for each arena.
interface MapArena {
  halfSize: number;
  blocks: { x: number; z: number; halfWidth: number; halfLength: number }[];
  round?: { radius: number };
}
const ARENAS: Record<string, MapArena> = { junkyard, parking, stadium };
const SIZE = 144;
const CENTER = SIZE / 2;
/** The bezel, the ticks and the glass around the radar. */
const BEZEL = 10;
const RADAR = CENTER - BEZEL;
/** Map pixels for each meter. The square arena fits in the radar. */
const SCALE = RADAR / (junkyard.halfSize * Math.SQRT2);
const RIM_TICKS = 24;

const COS_45 = Math.SQRT1_2;
/** The same turn as the camera (`yawDeg` 45): the camera looks from the +X +Z corner. */
const ARENA_TRANSFORM = `translate(${CENTER} ${CENTER}) rotate(45) scale(${SCALE})`;

// AIDEV-NOTE: Change this and ARENA_TRANSFORM when `yawDeg` in camera.json changes.
const toMap = (x: number, z: number): [number, number] => [
  CENTER + (x - z) * COS_45 * SCALE,
  CENTER + (x + z) * COS_45 * SCALE,
];

/** The small round map with the arena and the trucks, at the bottom left. */
export const Minimap = () => {
  useMapStore((state) => state.version);
  const { trucks } = useMapStore.getState();
  const arenaId = useSetupStore((state) => state.arenaId);
  const arena = ARENAS[arenaId] ?? junkyard;
  const half = arena.halfSize;
  const dots = [];
  for (let i = 0; i + MAP_FIELDS <= trucks.length; i += MAP_FIELDS) {
    const [x, y] = toMap(trucks[i], trucks[i + 1]);
    dots.push(
      <rect
        key={i}
        className={styles.truck}
        data-alive={trucks[i + 2] === 1}
        data-player={trucks[i + 3] === 1}
        x={Math.round(x) - 3}
        y={Math.round(y) - 3}
        width={6}
        height={6}
      />
    );
  }

  return (
    <svg
      className={styles.map}
      role="img"
      aria-label="Map"
      width={SIZE}
      height={SIZE}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
    >
      <circle className={styles.bezel} cx={CENTER} cy={CENTER} r={CENTER - 2} />
      <circle className={styles.rim} cx={CENTER} cy={CENTER} r={CENTER - 5} />
      {Array.from({ length: RIM_TICKS }, (_, i) => (
        <rect
          key={i}
          className={i % 6 === 0 ? styles.majorTick : styles.tick}
          x={CENTER - 1}
          y={3}
          width={2}
          height={i % 6 === 0 ? 6 : 3}
          transform={`rotate(${(i * 360) / RIM_TICKS} ${CENTER} ${CENTER})`}
        />
      ))}
      <circle className={styles.screen} cx={CENTER} cy={CENTER} r={RADAR} />
      <g transform={ARENA_TRANSFORM} shapeRendering="crispEdges">
        {arena.round ? (
          <circle className={styles.arena} r={arena.round.radius} />
        ) : (
          <rect
            className={styles.arena}
            x={-half}
            y={-half}
            width={half * 2}
            height={half * 2}
          />
        )}
        {arena.blocks.map((b) => (
          <rect
            key={`${b.x},${b.z}`}
            className={styles.block}
            x={b.x - b.halfWidth}
            y={b.z - b.halfLength}
            width={b.halfWidth * 2}
            height={b.halfLength * 2}
          />
        ))}
      </g>
      <g className={styles.grid}>
        <circle cx={CENTER} cy={CENTER} r={RADAR / 3} />
        <circle cx={CENTER} cy={CENTER} r={(RADAR * 2) / 3} />
        <line x1={CENTER - RADAR} y1={CENTER} x2={CENTER + RADAR} y2={CENTER} />
        <line x1={CENTER} y1={CENTER - RADAR} x2={CENTER} y2={CENTER + RADAR} />
      </g>
      <path
        className={styles.sweep}
        d={`M ${CENTER} ${CENTER} L ${CENTER} ${CENTER - RADAR} A ${RADAR} ${RADAR} 0 0 1 ${CENTER + RADAR * Math.sin(Math.PI / 6)} ${CENTER - RADAR * Math.cos(Math.PI / 6)} Z`}
      />
      <g shapeRendering="crispEdges">{dots}</g>
      <circle className={styles.glass} cx={CENTER} cy={CENTER} r={RADAR} />
    </svg>
  );
};
