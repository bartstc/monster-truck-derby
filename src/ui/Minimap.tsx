import junkyard from "@/data/arenas/junkyard.json";
import parking from "@/data/arenas/parking.json";
import stadium from "@/data/arenas/stadium.json";
import matchData from "@/data/match.json";
import obstacles from "@/data/obstacles.json";

import styles from "./Minimap.module.css";
import { BARREL_FIELDS, MAP_FIELDS, useMapStore } from "./stores/map-store";
import { useSetupStore } from "./stores/setup-store";

interface MapArena {
  halfSize: number;
  blocks: { x: number; z: number; halfWidth: number; halfLength: number }[];
  halfLength?: number;
  round?: { radius: number };
  pits?: { x: number; z: number; radius: number }[];
  spikes?: { x: number; z: number; normalX: number; width: number }[];
  barrels?: { x: number; z: number }[];
  movers?: {
    look: string;
    x: number;
    z: number;
    yawRad: number;
    travel?: number;
  }[];
}
const ARENAS: Record<string, MapArena> = { junkyard, parking, stadium };
const SIZE = 144;
const CENTER = SIZE / 2;
/** The bezel, the ticks and the glass around the radar. */
const BEZEL = 10;
const RADAR = CENTER - BEZEL;
/** Map pixels for each meter. The largest arena fits in the radar: the half diagonal of the Junkyard is 84.9 m. */
const SCALE = RADAR / Math.hypot(junkyard.halfSize, junkyard.halfSize);
/** The thickness of a spike wall on the map, in meters. It is more than the real one, so that the player sees it. */
const SPIKES_DEPTH = 5;
/** The size of a barrel on the map, in meters. It is also more than the real one. */
const BARREL_SIZE = 3;
const RIM_TICKS = 24;
const MOVERS: Record<
  string,
  { halfLength: number; radius: number; spins: boolean }
> = obstacles.movers;

const COS_45 = Math.SQRT1_2;
/** The same turn as the camera (`yawDeg` 45): the camera looks from the +X +Z corner. */
const ARENA_TRANSFORM = `translate(${CENTER} ${CENTER}) rotate(45) scale(${SCALE})`;

// AIDEV-NOTE: Change this, ARENA_TRANSFORM and the turn of the arrows when `yawDeg` in camera.json changes.
const toMap = (x: number, z: number): [number, number] => [
  CENTER + (x - z) * COS_45 * SCALE,
  CENTER + (x + z) * COS_45 * SCALE,
];

/** An arrow head that points to +X, in map pixels. */
const ARROW = "M 7 0 L -5 -6 L -2 0 L -5 6 Z";

/** The small round map with the arena and the trucks, at the bottom left. */
export const Minimap = () => {
  useMapStore((state) => state.version);
  const { trucks, barrels } = useMapStore.getState();
  const arenaId = useSetupStore((state) => state.arenaId);
  const arena: MapArena = ARENAS[arenaId] ?? junkyard;
  const half = arena.halfSize;
  const halfZ = arena.halfLength ?? half;
  const arrows = [];
  for (let i = 0; i + MAP_FIELDS <= trucks.length; i += MAP_FIELDS) {
    const [x, y] = toMap(trucks[i], trucks[i + 1]);
    const alive = trucks[i + 2] === 1;
    const { ramp, step } = matchData.trucks[trucks[i + 5]].marker;
    arrows.push(
      <path
        key={i}
        className={styles.truck}
        data-alive={alive}
        data-player={trucks[i + 3] === 1}
        style={alive ? { fill: `var(--${ramp}-${step})` } : undefined}
        d={ARROW}
        transform={`translate(${Math.round(x)} ${Math.round(y)}) rotate(${Math.round(trucks[i + 4]) + 45})`}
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
            y={-halfZ}
            width={half * 2}
            height={halfZ * 2}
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
        {arena.pits?.map((p) => (
          <circle
            key={`${p.x},${p.z}`}
            className={styles.trap}
            cx={p.x}
            cy={p.z}
            r={p.radius}
          />
        ))}
        {arena.movers?.map(({ look, x, z, yawRad, travel = 0 }) => {
          const { halfLength, radius, spins } = MOVERS[look];
          if (spins) {
            const r = halfLength + radius;
            return (
              <circle
                key={`${x},${z}`}
                className={styles.path}
                cx={x}
                cy={z}
                r={r}
              />
            );
          }
          const reach = travel + halfLength;
          const dx = Math.sin(yawRad) * reach;
          const dz = Math.cos(yawRad) * reach;
          return reach > 0 ? (
            <line
              key={`${x},${z}`}
              className={styles.path}
              x1={x - dx}
              y1={z - dz}
              x2={x + dx}
              y2={z + dz}
            />
          ) : (
            <circle
              key={`${x},${z}`}
              className={styles.bumper}
              cx={x}
              cy={z}
              r={2}
            />
          );
        })}
        {arena.spikes?.map(({ x, z, normalX, width }) => {
          const sizeX = normalX === 0 ? width : SPIKES_DEPTH;
          const sizeZ = normalX === 0 ? SPIKES_DEPTH : width;
          return (
            <rect
              key={`${x},${z}`}
              className={styles.trap}
              x={x - sizeX / 2}
              y={z - sizeZ / 2}
              width={sizeX}
              height={sizeZ}
            />
          );
        })}
        {arena.barrels?.map(
          ({ x, z }, i) =>
            barrels[i * BARREL_FIELDS + 2] === 1 && (
              <rect
                key={`${x},${z}`}
                className={styles.trap}
                x={barrels[i * BARREL_FIELDS] - BARREL_SIZE / 2}
                y={barrels[i * BARREL_FIELDS + 1] - BARREL_SIZE / 2}
                width={BARREL_SIZE}
                height={BARREL_SIZE}
              />
            )
        )}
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
      <g shapeRendering="crispEdges">{arrows}</g>
      <circle className={styles.glass} cx={CENTER} cy={CENTER} r={RADAR} />
    </svg>
  );
};
