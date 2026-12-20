import {
  type BufferGeometry,
  Group,
  InstancedMesh,
  type Material,
  MathUtils,
  Matrix4,
  Mesh,
  type Object3D,
  Quaternion,
  Vector3,
} from "three";

import { DT } from "@/sim/constants";
import { type TruckState } from "@/sim/types";
import { type TruckTuning } from "@/sim/vehicle/truck";

import { type GroundLight } from "./ground-light";
import {
  EFFECT_LAYER,
  HIDDEN_LAYER,
  HIDDEN_ORDER,
  TRUCK_ORDER,
} from "./layers";
import { type PaintAtlas, type Ramps } from "./paint-map";
import {
  createBodyGeometry,
  createBrakeLampGeometry,
  createFlameGeometry,
  createStrutGeometry,
  createWheelGeometry,
  exhaustX,
  exhaustY,
  exhaustZ,
} from "./truck-geometry";

const UP = new Vector3(0, 1, 0);
const AXLE_THICKNESS = 0.2;
const SHOCK_THICKNESS = 0.15;
/** The flames change their length in steps, as in a pixel animation. In meters. */
const FLAME_LENGTHS = [1.3, 0.9, 1.6, 1.1];
const TICKS_PER_FLAME = 5;
/** Two axles, and one shock absorber for each wheel. */
const STRUT_COUNT = 6;

/** The `rearGlow` values in `src/data/render.json`. */
export interface RearGlowTuning {
  brakeIntensity: number;
  boostIntensity: number;
  /** The reach of the light in meters. */
  distance: number;
}

/** The shape of a truck. The shared materials come from the renderer. */
export class TruckView {
  readonly object = new Group();
  /** The end of the left exhaust pipe, relative to the chassis. */
  readonly exhaust: Vector3;
  private readonly geometries: BufferGeometry[];
  /** Same order as `TruckState.wheels`. */
  private readonly wheels: Mesh[] = [];
  private readonly struts: InstancedMesh;
  /** The meshes that change their material for a wreck. */
  private readonly painted: Mesh[] = [];
  /** Visible only during the boost. */
  private readonly flames: Mesh;
  private readonly brakeLamps: Mesh;
  /** The light of the flames and the brake lamps. The light budget selects which trucks get a real light. */
  readonly rearGlow = { position: new Vector3(), intensity: 0 };

  private readonly target = new Quaternion();
  private readonly from = new Vector3();
  private readonly to = new Vector3();
  private readonly direction = new Vector3();
  private readonly scale = new Vector3();
  private readonly rotation = new Quaternion();
  private readonly matrix = new Matrix4();

  constructor(
    private readonly size: TruckTuning["body"],
    private readonly material: Material,
    private readonly wreckMaterial: Material,
    glowMaterial: Material,
    hiddenMaterial: Material,
    atlas: PaintAtlas,
    ramps: Ramps,
    private readonly glowTuning: RearGlowTuning,
    private readonly groundLight: GroundLight
  ) {
    const body = createBodyGeometry(size, ramps, atlas);
    const wheel = createWheelGeometry(size, ramps, atlas);
    const strut = createStrutGeometry(ramps, atlas);
    const flame = createFlameGeometry(size, ramps, atlas);
    const lamps = createBrakeLampGeometry(size, ramps, atlas);
    this.geometries = [body, wheel, strut, flame, lamps];

    this.exhaust = new Vector3(exhaustX(size), exhaustY(size), exhaustZ(size));
    const bodyMesh = new Mesh(body, material);
    this.painted.push(bodyMesh);
    this.object.add(bodyMesh);
    for (let i = 0; i < 4; i++) {
      const mesh = new Mesh(wheel, material);
      // Steer first, and then spin around the axle.
      mesh.rotation.order = "YXZ";
      mesh.position.x = i % 2 === 0 ? size.wheelX : -size.wheelX;
      mesh.position.z = i < 2 ? size.wheelZ : -size.wheelZ;
      this.wheels.push(mesh);
      this.painted.push(mesh);
      this.object.add(mesh);
    }
    this.struts = new InstancedMesh(strut, material, STRUT_COUNT);
    this.struts.frustumCulled = false;
    this.painted.push(this.struts);
    this.object.add(this.struts);

    for (const child of this.object.children) {
      child.castShadow = true;
      child.receiveShadow = true;
      child.renderOrder = TRUCK_ORDER;
    }
    this.addHiddenCopy(this.object, body, hiddenMaterial);
    for (const mesh of this.wheels) {
      this.addHiddenCopy(mesh, wheel, hiddenMaterial);
    }

    // After the loop, because lights have no shadow.
    this.flames = new Mesh(flame, glowMaterial);
    this.flames.position.z = exhaustZ(size);
    this.brakeLamps = new Mesh(lamps, glowMaterial);
    this.flames.layers.set(EFFECT_LAYER);
    this.brakeLamps.layers.set(EFFECT_LAYER);
    this.object.add(this.flames, this.brakeLamps);
  }

  /** Shows the truck between two ticks. */
  update(
    prev: Readonly<TruckState>,
    curr: Readonly<TruckState>,
    alpha: number,
    tick: number
  ): void {
    const { object, target } = this;
    object.position.set(
      MathUtils.lerp(prev.pos.x, curr.pos.x, alpha),
      MathUtils.lerp(prev.pos.y, curr.pos.y, alpha),
      MathUtils.lerp(prev.pos.z, curr.pos.z, alpha)
    );
    target.set(curr.rot.x, curr.rot.y, curr.rot.z, curr.rot.w);
    object.quaternion
      .set(prev.rot.x, prev.rot.y, prev.rot.z, prev.rot.w)
      .slerp(target, alpha);

    for (let i = 0; i < this.wheels.length; i++) {
      const from = prev.wheels[i];
      const to = curr.wheels[i];
      const { position, rotation } = this.wheels[i];
      position.y =
        this.size.wheelY -
        MathUtils.lerp(from.suspensionLength, to.suspensionLength, alpha);
      rotation.y = MathUtils.lerp(from.steerRad, to.steerRad, alpha);
      rotation.x = MathUtils.lerp(from.spinRad, to.spinRad, alpha);
    }
    this.updateStruts();
    const wreck = curr.hp === 0;
    const paint = wreck ? this.wreckMaterial : this.material;
    for (const mesh of this.painted) mesh.material = paint;
    this.updateLights(curr, tick);
    this.updateGroundLight(curr.boostActive && !wreck, tick);
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    this.struts.dispose();
    this.groundLight.dispose();
  }

  private updateLights(
    { boostActive, brakeLights }: Readonly<TruckState>,
    tick: number
  ): void {
    const { flames, brakeLamps, rearGlow, glowTuning, object, size } = this;
    const step = Math.floor(tick / TICKS_PER_FLAME) % FLAME_LENGTHS.length;
    flames.visible = boostActive;
    flames.scale.z = FLAME_LENGTHS[step];
    brakeLamps.visible = brakeLights;

    rearGlow.position
      .set(0, 0.3, exhaustZ(size) - 0.7)
      .applyQuaternion(object.quaternion)
      .add(object.position);
    rearGlow.intensity = Math.max(
      boostActive ? glowTuning.boostIntensity * FLAME_LENGTHS[step] : 0,
      brakeLights ? glowTuning.brakeIntensity : 0
    );
  }

  private addHiddenCopy(
    parent: Object3D,
    geometry: BufferGeometry,
    material: Material
  ): void {
    const copy = new Mesh(geometry, material);
    copy.layers.set(HIDDEN_LAYER);
    copy.renderOrder = HIDDEN_ORDER;
    parent.add(copy);
  }

  private updateGroundLight(boostActive: boolean, tick: number): void {
    const { object, wheels, size } = this;
    const height = object.position.y + wheels[2].position.y - size.wheelRadius;
    this.groundLight.update(object, height, boostActive, tick * DT);
  }

  private updateStruts(): void {
    const { wheels, from, to, size } = this;
    for (let axle = 0; axle < 2; axle++) {
      from.copy(wheels[axle * 2].position);
      to.copy(wheels[axle * 2 + 1].position);
      this.setStrut(axle, AXLE_THICKNESS);
    }
    for (let i = 0; i < wheels.length; i++) {
      const { x, y, z } = wheels[i].position;
      from.set(x * 0.45, size.halfHeight * 0.5, z * 0.8);
      to.set(x * 0.62, y, z);
      this.setStrut(2 + i, SHOCK_THICKNESS);
    }
    this.struts.instanceMatrix.needsUpdate = true;
  }

  /** Stretches a strut between `from` and `to`. */
  private setStrut(index: number, thickness: number): void {
    const { from, to, direction } = this;
    direction.subVectors(to, from);
    const length = direction.length();
    this.rotation.setFromUnitVectors(UP, direction.divideScalar(length));
    this.scale.set(thickness, length, thickness);
    this.matrix.compose(from, this.rotation, this.scale);
    this.struts.setMatrixAt(index, this.matrix);
  }
}
