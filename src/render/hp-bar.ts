import {
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  type Quaternion,
  type Vector3,
} from "three";

import { EFFECT_LAYER } from "./layers";

const WIDTH = 2.4;
const HEIGHT = 0.3;
const BORDER = 0.1;
/** Above the center of the truck. In meters. */
const LIFT = 2.6;
/** The bar is not visible for a truck at a larger distance from the player. In meters. */
const MAX_DISTANCE = 40;

/** A bar that faces the camera and shows the HP of one truck. Not for the player. */
export class HpBar {
  readonly object = new Group();
  private readonly geometry = new PlaneGeometry(1, 1);
  private readonly materials: MeshBasicMaterial[];
  private readonly fill: Mesh;
  private readonly fillMaterial: MeshBasicMaterial;
  private readonly high: Color;
  private readonly low: Color;

  constructor(back: string, high: string, low: string) {
    this.high = new Color(high);
    this.low = new Color(low);
    // AIDEV-NOTE: The alpha of the picture is the bloom strength. An alpha below 1 makes the bar glow less.
    const create = (color: string) =>
      new MeshBasicMaterial({ color, depthTest: false, depthWrite: false });
    const backMaterial = create(back);
    this.fillMaterial = create(high);
    this.materials = [backMaterial, this.fillMaterial];

    const backMesh = new Mesh(this.geometry, backMaterial);
    backMesh.scale.set(WIDTH + BORDER * 2, HEIGHT + BORDER * 2, 1);
    this.fill = new Mesh(this.geometry, this.fillMaterial);
    this.fill.position.z = 0.01;
    for (const mesh of [backMesh, this.fill]) {
      mesh.layers.set(EFFECT_LAYER);
      mesh.renderOrder = 10;
      this.object.add(mesh);
    }
  }

  update(
    truck: Readonly<Vector3>,
    focus: Readonly<Vector3>,
    facing: Readonly<Quaternion>,
    share: number
  ): void {
    const { object, fill } = this;
    object.visible = share > 0 && truck.distanceTo(focus) < MAX_DISTANCE;
    if (!object.visible) return;
    object.position.copy(truck).setY(truck.y + LIFT);
    object.quaternion.copy(facing);
    fill.scale.set(WIDTH * share, HEIGHT, 1);
    fill.position.x = (WIDTH * (share - 1)) / 2;
    this.fillMaterial.color.copy(share > 0.25 ? this.high : this.low);
  }

  dispose(): void {
    this.geometry.dispose();
    for (const material of this.materials) material.dispose();
  }
}
