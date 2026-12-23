import {
  BoxGeometry,
  Color,
  CustomBlending,
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  OneFactor,
  Quaternion,
  Vector3,
  ZeroFactor,
} from "three";

import { EFFECT_LAYER } from "./layers";

/** The `wreckFire` values in `src/data/render.json`. */
export interface WreckFireTuning {
  /** Blocks that fly away at the explosion. */
  blastCount: number;
  /** In m/s. */
  blastSpeed: number;
  blastLifeSeconds: number;
  /** Time between two flame blocks of a burning wreck. */
  flameIntervalSeconds: number;
  flameLifeSeconds: number;
  /** In m/s. */
  flameRiseSpeed: number;
  /** The size of the largest block in meters. */
  blockSize: number;
}

/** A spark is a thin line along its path. A plate is a flat piece of metal that tumbles. */
export type BlockShape = "block" | "spark" | "plate";

const MAX_BLOCKS = 400;
/** The length of a spark, as a multiple of its width. It becomes shorter with its age. */
const SPARK_LENGTH = 9;
/** The thickness and the width of a plate, as shares of its length. */
const PLATE_THICKNESS = 0.18;
const PLATE_WIDTH = 0.6;
/** In rad/s. */
const PLATE_SPIN = 11;
const FORWARD = new Vector3(0, 0, 1);
const GRAVITY = 9.8;
/** The golden ratio spreads the flames evenly, without a random number. */
const GOLDEN = 0.618034;

interface Block {
  readonly start: Vector3;
  readonly velocity: Vector3;
  bornAt: number;
  life: number;
  size: number;
  /** Falls down. A flame rises. */
  heavy: boolean;
  color: Color;
}

/** The explosion of a truck at its elimination, and the flames of the wreck after it. One draw call. */
export class WreckFire {
  readonly object: InstancedMesh;
  private readonly geometry = new BoxGeometry(1, 1, 1);
  private readonly material: MeshBasicMaterial;
  private readonly blocks: Block[];
  /** From the youngest to the oldest block. */
  private readonly colors: Color[];
  private readonly nextFlameAt = new Map<number, number>();
  private next = 0;
  private sequence = 0;

  private readonly point = new Vector3();
  private readonly scale = new Vector3();
  private readonly direction = new Vector3();
  private readonly rotation = new Quaternion();
  private readonly matrix = new Matrix4();

  constructor(
    colors: readonly string[],
    private readonly tuning: WreckFireTuning,
    glow = true,
    private readonly shape: BlockShape = "block"
  ) {
    // AIDEV-NOTE: The alpha of 1 gives the full bloom, as with the flames of the boost. Without glow, the alpha is 0.
    this.material = new MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      ...(!glow && {
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: ZeroFactor,
        blendSrcAlpha: ZeroFactor,
        blendDstAlpha: ZeroFactor,
      }),
    });
    this.colors = colors.map((color) => new Color(color));
    this.blocks = Array.from({ length: MAX_BLOCKS }, () => ({
      start: new Vector3(),
      velocity: new Vector3(),
      bornAt: -Infinity,
      life: 1,
      size: 0,
      heavy: false,
      color: this.colors[0],
    }));
    this.object = new InstancedMesh(this.geometry, this.material, MAX_BLOCKS);
    this.object.instanceMatrix.setUsage(DynamicDrawUsage);
    this.object.setColorAt(0, this.colors[0]);
    this.object.count = 0;
    this.object.frustumCulled = false;
    this.object.layers.set(EFFECT_LAYER);
  }

  /** Blocks fly away in all directions and up. `share` multiplies the number of blocks. */
  blast(pos: Readonly<Vector3>, seconds: number, share = 1): void {
    const { blastCount, blastSpeed, blastLifeSeconds, blockSize } = this.tuning;
    const count = Math.max(1, Math.round(blastCount * share));
    for (let i = 0; i < count; i++) {
      // AIDEV-NOTE: Not `nextShare`: a few calls for each block make a tidy curve, not a burst. Only visual.
      const spread = Math.random();
      const angle = spread * Math.PI * 2;
      const speed = blastSpeed * (0.4 + Math.random() * 0.6);
      const block = this.add(pos, seconds, blastLifeSeconds, true);
      block.velocity.set(
        Math.cos(angle) * speed,
        speed * (0.3 + Math.random() * 0.8),
        Math.sin(angle) * speed
      );
      block.size = blockSize * (0.4 + Math.random() * 0.6);
    }
  }

  /** The flames of a wreck. Call it one time for each frame. */
  burn(id: number, pos: Readonly<Vector3>, seconds: number): void {
    const { flameIntervalSeconds, flameLifeSeconds, flameRiseSpeed } =
      this.tuning;
    if (seconds < (this.nextFlameAt.get(id) ?? 0)) return;
    this.nextFlameAt.set(id, seconds + flameIntervalSeconds);
    const share = this.nextShare();
    const block = this.add(pos, seconds, flameLifeSeconds, false);
    block.start.x += (share - 0.5) * 1.6;
    block.start.z += (this.nextShare() - 0.5) * 2.4;
    block.velocity.set(0, flameRiseSpeed * (0.6 + share * 0.6), 0);
    block.size = this.tuning.blockSize * (0.5 + share * 0.4);
  }

  /** One block at `pos` with its own speed. For effects that make their own patterns. */
  spawn(
    pos: Readonly<Vector3>,
    velocity: Readonly<Vector3>,
    life: number,
    size: number,
    heavy: boolean,
    seconds: number,
    color?: Color
  ): void {
    const block = this.add(pos, seconds, life, heavy);
    if (color) block.color = color;
    block.start.y = pos.y;
    block.velocity.copy(velocity);
    block.size = size;
  }

  /** Moves the blocks. Call it one time for each frame. */
  update(seconds: number): void {
    const { object, point, scale, rotation, matrix } = this;
    let count = 0;
    for (const block of this.blocks) {
      const age = Math.max(0, seconds - block.bornAt);
      const share = age / block.life;
      if (share >= 1) continue;

      point.copy(block.start).addScaledVector(block.velocity, age);
      if (block.heavy) point.y -= 0.5 * GRAVITY * age * age;
      // The floor of a valley is below 0, and a block that starts there stays at its height or above it.
      point.y = Math.max(point.y, Math.min(block.start.y, 0));
      this.pose(block, age, share);
      matrix.compose(point, rotation, scale);
      object.setMatrixAt(count, matrix);
      // Pixel art has no soft fade: the color changes in steps.
      const step = Math.min(
        this.colors.length - 1,
        Math.floor(share * this.colors.length)
      );
      object.setColorAt(count, this.colors[step]);
      count += 1;
    }
    object.count = count;
    object.instanceMatrix.needsUpdate = true;
    if (object.instanceColor) object.instanceColor.needsUpdate = true;
  }

  clear(): void {
    for (const block of this.blocks) block.bornAt = -Infinity;
    this.nextFlameAt.clear();
    this.object.count = 0;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.object.dispose();
  }

  /** Sets `rotation` and `scale` for the shape of the block at `point`. */
  private pose({ velocity, size }: Block, age: number, share: number): void {
    const { point, scale, direction, rotation } = this;
    const landed = point.y === 0;
    if (this.shape === "spark") {
      direction.copy(velocity);
      direction.y = landed ? 0 : direction.y - GRAVITY * age;
      rotation.setFromUnitVectors(FORWARD, direction.normalize());
      scale.set(size, size, size * SPARK_LENGTH * (1 - share * 0.7));
    } else if (this.shape === "plate") {
      // It tumbles forward along its path, and it lies flat on the floor.
      direction.set(velocity.z, 0, -velocity.x).normalize();
      rotation.setFromAxisAngle(direction, landed ? 0 : age * PLATE_SPIN);
      scale.set(size * PLATE_WIDTH, size * PLATE_THICKNESS, size);
    } else {
      rotation.identity();
      scale.setScalar(size);
    }
  }

  private add(
    pos: Readonly<Vector3>,
    seconds: number,
    life: number,
    heavy: boolean
  ): Block {
    const block = this.blocks[this.next];
    this.next = (this.next + 1) % MAX_BLOCKS;
    block.start.copy(pos);
    block.start.y += 0.8;
    block.bornAt = seconds;
    block.life = life * (0.7 + this.nextShare() * 0.3);
    block.heavy = heavy;
    return block;
  }

  private nextShare(): number {
    this.sequence = (this.sequence + GOLDEN) % 1;
    return this.sequence;
  }
}
