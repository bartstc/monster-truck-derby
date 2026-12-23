import {
  BoxGeometry,
  type BufferGeometry,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Vector3,
} from "three";

import { type FloorTuning } from "./ground";
import { type LightSource } from "./light-budget";
import { type LitterData } from "./litter";
import { type Ramps } from "./paint-map";
import {
  createFenceGeometry,
  createLampShadeGeometry,
  createPostGeometry,
  PROP_SHAPES,
} from "./prop-geometry";
import { SURFACE_ID, type SurfaceMaterials } from "./surface-materials";

/** A cable must not be thinner than one art pixel. In meters. */
const CABLE_THICKNESS = 0.1;
/** The top of a lamp is at the cable. */
const LAMP_HEIGHT = 0.75;

/** The data in `src/data/arena-props/`. The sim does not know it. */
export interface PropsData {
  litter: LitterData;
  lamps: readonly { x: number; z: number }[];
  props: readonly {
    /** A key of `PROP_SHAPES`. */
    type: string;
    x: number;
    z: number;
    yawRad: number;
    /** The height of the floor of the prop, for a pile. The default is 0. */
    y?: number;
  }[];
  floor: FloorTuning;
  /** The distance of the fence from the center of the arena. */
  fence?: { offset: number; segmentLength: number };
  /** One cable along X for each z that has a lamp. Without it, each lamp has its own post. */
  cables?: { height: number; halfLength: number };
  /** The height of the posts, if there are no cables. In meters. */
  lampHeight?: number;
}

/** All objects that a truck cannot touch. One instanced mesh for each shape. */
export class PropsView {
  readonly object = new Group();
  /** The places of the lamps, for the light budget and the shafts. */
  readonly lamps: readonly LightSource[];
  private readonly geometries: BufferGeometry[] = [];
  private readonly meshes: InstancedMesh[] = [];

  constructor(
    data: PropsData,
    ramps: Ramps,
    environment: Ramps,
    surfaces: SurfaceMaterials
  ) {
    const { fence, cables, props } = data;
    const colors = { ...ramps, ...environment };
    const material = surfaces.create({
      id: SURFACE_ID.prop,
      vertexColors: true,
    });
    const bulb = surfaces.create({
      id: SURFACE_ID.prop,
      emissive: ramps.chrome[1],
    });

    for (const [type, createShape] of Object.entries(PROP_SHAPES)) {
      const places = props
        .filter((prop) => prop.type === type)
        .map(({ x, y = 0, z, yawRad }) =>
          new Matrix4().makeRotationY(yawRad).setPosition(x, y, z)
        );
      // The palette of another arena does not have the ramps that the other shapes need.
      if (places.length > 0) this.add(createShape(colors), material, places);
    }

    if (fence) {
      this.add(
        createFenceGeometry(ramps, fence.segmentLength),
        material,
        this.fencePlaces(fence)
      );
    }

    const postHeight = cables?.height ?? data.lampHeight ?? 0;
    const lampY = postHeight - LAMP_HEIGHT;
    this.lamps = data.lamps.map(({ x, z }) => ({
      position: new Vector3(x, lampY, z),
      intensity: 1,
    }));
    const lampPlaces = this.lamps.map(({ position: { x, y, z } }) =>
      new Matrix4().makeTranslation(x, y, z)
    );
    if (lampPlaces.length === 0) return;
    this.add(createLampShadeGeometry(ramps), material, lampPlaces);
    this.add(
      new BoxGeometry(0.8, 0.16, 0.8).translate(0, -0.08, 0),
      bulb,
      lampPlaces
    );

    if (!cables) {
      this.add(
        createPostGeometry(ramps, postHeight),
        material,
        data.lamps.map(({ x, z }) => new Matrix4().makeTranslation(x, 0, z))
      );
      return;
    }
    const cableZ = [...new Set(data.lamps.map(({ z }) => z))];
    this.add(
      createPostGeometry(ramps, cables.height),
      material,
      cableZ.flatMap((z) =>
        [-1, 1].map((side) =>
          new Matrix4().makeTranslation(side * cables.halfLength, 0, z)
        )
      )
    );
    const cable = this.add(
      new BoxGeometry(cables.halfLength * 2, CABLE_THICKNESS, CABLE_THICKNESS),
      surfaces.create({ id: SURFACE_ID.prop, color: ramps.navy[1] }),
      cableZ.map((z) => new Matrix4().makeTranslation(0, cables.height, z))
    );
    // The shadow map has too few pixels for a cable.
    cable.castShadow = false;
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    for (const mesh of this.meshes) mesh.dispose();
  }

  private fencePlaces({
    offset,
    segmentLength,
  }: NonNullable<PropsData["fence"]>) {
    const count = Math.ceil((offset * 2) / segmentLength);
    return [0, 1, 2, 3].flatMap((side) => {
      const turn = new Matrix4().makeRotationY((side * Math.PI) / 2);
      return Array.from({ length: count }, (_, i) =>
        new Matrix4()
          .makeTranslation((i + 0.5 - count / 2) * segmentLength, 0, -offset)
          .premultiply(turn)
      );
    });
  }

  private add(
    geometry: BufferGeometry,
    material: Material,
    places: readonly Matrix4[]
  ): InstancedMesh {
    const mesh = new InstancedMesh(geometry, material, places.length);
    places.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // The bounds must include all instances. Three.js calculates them from the matrices.
    mesh.computeBoundingSphere();
    this.geometries.push(geometry);
    this.meshes.push(mesh);
    this.object.add(mesh);
    return mesh;
  }
}
