import {
  DataTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  RingGeometry,
  Sprite,
  SpriteMaterial,
  type Vector3,
} from "three";

import { roundFloorHeight } from "@/lib/round-arena";
import { type ArenaData } from "@/sim/arena";
import { type PowerupKind, type SimState, type TruckState } from "@/sim/types";

import { EFFECT_LAYER } from "./layers";
import { type Ramps } from "./paint-map";

/** 8×8 pixel icons. "1" is a pixel of the icon. */
const ICONS: Record<PowerupKind, string[]> = {
  boost: [
    "00001100",
    "00011000",
    "00110000",
    "01111110",
    "00001100",
    "00011000",
    "00110000",
    "01100000",
  ],
  repair: [
    "00111100",
    "00111100",
    "11111111",
    "11111111",
    "11111111",
    "11111111",
    "00111100",
    "00111100",
  ],
  shield: [
    "11111111",
    "11111111",
    "11111111",
    "11111111",
    "01111110",
    "01111110",
    "00111100",
    "00011000",
  ],
};
const ICON_PIXELS = 8;
const KINDS: readonly PowerupKind[] = ["boost", "repair", "shield"];

/** In meters. */
const PAD_ICON_SIZE = 1.6;
const PAD_ICON_HEIGHT = 1.6;
const BOB_HEIGHT = 0.3;
const PAD_RADIUS = 2.2;
const SHIELD_RADIUS = 3;
const SPEED_RADIUS = 2.6;
/** Above the HP bar of a bot. */
const EFFECT_ICON_HEIGHT = 3.4;
const EFFECT_ICON_SIZE = 0.9;
const FLASH_SIZE = 1.4;
const FLASH_START_HEIGHT = 2;
const FLASH_RISE = 2;
const BOB_SPEED = 3;
const FLASH_SECONDS = 0.5;
/** The ring blinks in the last second of an effect. In ticks. */
const BLINK_TICKS = 60;
const BLINK_HALF_TICKS = 6;

const createIcon = (rows: readonly string[]): DataTexture => {
  const data = new Uint8Array(ICON_PIXELS * ICON_PIXELS * 4);
  for (let y = 0; y < ICON_PIXELS; y++) {
    for (let x = 0; x < ICON_PIXELS; x++) {
      // The rows go from the top, and the texture goes from the bottom.
      const i = ((ICON_PIXELS - 1 - y) * ICON_PIXELS + x) * 4;
      const on = rows[y][x] === "1" ? 255 : 0;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = on;
    }
  }
  const texture = new DataTexture(data, ICON_PIXELS, ICON_PIXELS);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
};

const onEffectLayer = <T extends Mesh | Sprite>(object: T): T => {
  object.layers.set(EFFECT_LAYER);
  return object;
};

/** The marks of a powerup that stays on a truck for a time. */
interface EffectMarks {
  ring: Mesh;
  icon: Sprite;
}

const showEffect = (
  { ring, icon }: EffectMarks,
  { x, y, z }: Readonly<Vector3>,
  ticks: number,
  bot: boolean,
  iconLift: number
): void => {
  const blinkOff =
    ticks < BLINK_TICKS && Math.floor(ticks / BLINK_HALF_TICKS) % 2 === 1;
  ring.visible = ticks > 0 && !blinkOff;
  ring.position.set(x, 0.1, z);
  icon.visible = bot && ticks > 0;
  icon.position.set(x, y + EFFECT_ICON_HEIGHT + iconLift, z);
};

interface TruckMarks {
  shield: EffectMarks;
  speed: EffectMarks;
  flash: Sprite;
  /** In seconds. A negative value is no flash. */
  flashStart: number;
}

/** The pads with their icons, and the marks of each truck: the rings and icons of the shield and the speed, and the flash of a pickup. */
export class PowerupView {
  readonly object = new Group();
  private readonly padRing = new RingGeometry(
    PAD_RADIUS - 0.3,
    PAD_RADIUS,
    16
  ).rotateX(-Math.PI / 2);
  private readonly shieldRing = new RingGeometry(
    SHIELD_RADIUS - 0.25,
    SHIELD_RADIUS,
    24
  ).rotateX(-Math.PI / 2);
  private readonly speedRing = new RingGeometry(
    SPEED_RADIUS - 0.25,
    SPEED_RADIUS,
    24
  ).rotateX(-Math.PI / 2);
  private readonly textures: Record<PowerupKind, DataTexture>;
  private readonly icons: Record<PowerupKind, SpriteMaterial>;
  /** One material for each flash, because its opacity changes. */
  private readonly flashMaterials: SpriteMaterial[] = [];
  private readonly padMaterial: MeshBasicMaterial;
  private readonly shieldMaterial: MeshBasicMaterial;
  private readonly speedMaterial: MeshBasicMaterial;
  private readonly padIcons: Sprite[];
  private readonly padHeights: number[];
  private readonly marks: TruckMarks[] = [];

  constructor(
    arena: ArenaData,
    private readonly ramps: Ramps
  ) {
    const colors: Record<PowerupKind, string> = {
      boost: ramps.cyan[2],
      repair: ramps.acid[1],
      shield: ramps.violet[3],
    };
    this.textures = {
      boost: createIcon(ICONS.boost),
      repair: createIcon(ICONS.repair),
      shield: createIcon(ICONS.shield),
    };
    const icon = (kind: PowerupKind) =>
      new SpriteMaterial({
        map: this.textures[kind],
        color: colors[kind],
        alphaTest: 0.5,
      });
    this.icons = {
      boost: icon("boost"),
      repair: icon("repair"),
      shield: icon("shield"),
    };
    this.padMaterial = new MeshBasicMaterial({ color: ramps.violet[1] });
    this.shieldMaterial = new MeshBasicMaterial({ color: ramps.violet[3] });
    this.speedMaterial = new MeshBasicMaterial({ color: ramps.cyan[2] });
    const { round } = arena;
    const floorHeights = arena.pads.map(({ x, z }) =>
      round ? roundFloorHeight(round, Math.hypot(x, z)) : 0
    );
    this.padHeights = arena.pads.map(
      ({ y }, i) => y ?? floorHeights[i] + PAD_ICON_HEIGHT
    );
    this.padIcons = arena.pads.map(({ x, z }, i) => {
      const pad = onEffectLayer(new Mesh(this.padRing, this.padMaterial));
      pad.position.set(x, floorHeights[i] + 0.05, z);
      const sprite = onEffectLayer(new Sprite(this.icons.boost));
      sprite.position.set(x, this.padHeights[i], z);
      sprite.scale.setScalar(PAD_ICON_SIZE);
      this.object.add(pad, sprite);
      return sprite;
    });
  }

  update(state: Readonly<SimState>, seconds: number): void {
    const bob = Math.sin(seconds * BOB_SPEED) * BOB_HEIGHT;
    for (let i = 0; i < this.padIcons.length; i++) {
      const sprite = this.padIcons[i];
      const pad = state.pads[i];
      sprite.visible = pad.respawnTicks === 0;
      sprite.material = this.icons[pad.kind];
      sprite.position.y = this.padHeights[i] + bob;
    }
  }

  /** The icon of the powerup rises from the truck and fades. `index` is the index in `SimState.trucks`. */
  pickup(index: number, kind: PowerupKind, seconds: number): void {
    const marks = this.marksOf(index);
    marks.flash.material.map = this.textures[kind];
    marks.flash.material.color.copy(this.icons[kind].color);
    marks.flashStart = seconds;
  }

  /** `bot` shows the icons of the effects above the HP bar. The HUD shows the effects of the player. */
  updateTruck(
    index: number,
    position: Readonly<Vector3>,
    { shieldTicks, speedTicks }: Readonly<TruckState>,
    bot: boolean,
    seconds: number
  ): void {
    const { shield, speed, flash, flashStart } = this.marksOf(index);
    showEffect(shield, position, shieldTicks, bot, 0);
    // With a shield, the speed icon is above the shield icon.
    showEffect(
      speed,
      position,
      speedTicks,
      bot,
      shieldTicks > 0 ? EFFECT_ICON_SIZE + 0.1 : 0
    );

    const age = (seconds - flashStart) / FLASH_SECONDS;
    flash.visible = flashStart >= 0 && age >= 0 && age < 1;
    if (!flash.visible) return;
    flash.position.set(
      position.x,
      position.y + FLASH_START_HEIGHT + age * FLASH_RISE,
      position.z
    );
    flash.material.opacity = 1 - age;
  }

  dispose(): void {
    this.padRing.dispose();
    this.shieldRing.dispose();
    this.speedRing.dispose();
    this.padMaterial.dispose();
    this.shieldMaterial.dispose();
    this.speedMaterial.dispose();
    for (const kind of KINDS) {
      this.textures[kind].dispose();
      this.icons[kind].dispose();
    }
    for (const material of this.flashMaterials) material.dispose();
  }

  /** The marks of a new truck. This allocates only once for each truck. */
  private marksOf(index: number): TruckMarks {
    while (this.marks.length <= index) {
      const shield = this.createEffect(
        this.shieldRing,
        this.shieldMaterial,
        "shield"
      );
      const speed = this.createEffect(
        this.speedRing,
        this.speedMaterial,
        "boost"
      );
      const material = new SpriteMaterial({
        color: this.ramps.chrome[1],
        alphaTest: 0.5,
        transparent: true,
      });
      this.flashMaterials.push(material);
      const flash = onEffectLayer(new Sprite(material));
      flash.scale.setScalar(FLASH_SIZE);
      this.marks.push({ shield, speed, flash, flashStart: -1 });
      this.object.add(flash);
    }
    return this.marks[index];
  }

  private createEffect(
    geometry: RingGeometry,
    material: MeshBasicMaterial,
    kind: PowerupKind
  ): EffectMarks {
    const ring = onEffectLayer(new Mesh(geometry, material));
    const icon = onEffectLayer(new Sprite(this.icons[kind]));
    icon.scale.setScalar(EFFECT_ICON_SIZE);
    this.object.add(ring, icon);
    return { ring, icon };
  }
}
