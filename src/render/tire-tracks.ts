import {
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  type Material,
  PlaneGeometry,
  Quaternion,
  type Vector2,
  Vector3,
  type WebGLProgramParametersWithUniforms,
} from "three";

import { DT } from "@/sim/constants";
import { type EntityId, type TruckState } from "@/sim/types";
import { type TruckTuning } from "@/sim/vehicle/truck";

import bayer from "./bayer.frag?raw";
import { SURFACE_ID, type SurfaceMaterials } from "./surface-materials";

/** The `tracks` values in `src/data/render.json`. */
export interface TrackTuning {
  /** Meters between two quads of one wheel. */
  segmentLength: number;
  fadeSeconds: number;
  /** Part of the width of the wheel. */
  widthShare: number;
}

const MAX_QUADS = 2000;
/** Keeps the quads above the floor, in meters. */
const LIFT = 0.03;

interface WheelTrail {
  /** The last quad of this wheel ends here. */
  readonly end: Vector3;
  active: boolean;
}

/** A ring buffer of quads behind the wheels. The oldest quads disappear first. */
export class TireTracks {
  readonly object: InstancedMesh;
  private readonly geometry = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  private readonly material: Material;
  private readonly birth = new InstancedBufferAttribute(
    new Float32Array(MAX_QUADS),
    1
  ).setUsage(DynamicDrawUsage);
  private readonly uniforms: {
    uNow: { value: number };
    uFadeSeconds: { value: number };
    uGridCell: { value: Vector2 };
  };
  private readonly trails = new Map<EntityId, WheelTrail[]>();
  private next = 0;

  private readonly rotation = new Quaternion();
  private readonly point = new Vector3();
  private readonly along = new Vector3();
  private readonly side = new Vector3();
  private readonly normal = new Vector3();
  private readonly matrix = new Matrix4();

  constructor(
    surfaces: SurfaceMaterials,
    color: string,
    private readonly tuning: TrackTuning,
    gridCell: Vector2
  ) {
    this.uniforms = {
      uNow: { value: 0 },
      uFadeSeconds: { value: tuning.fadeSeconds },
      uGridCell: { value: gridCell },
    };
    this.geometry.setAttribute("aBirth", this.birth);
    this.material = surfaces.create({
      id: SURFACE_ID.ground,
      color,
      depthWrite: false,
      extension: { name: "tracks", extend: this.extend },
    });
    this.object = new InstancedMesh(this.geometry, this.material, MAX_QUADS);
    this.object.instanceMatrix.setUsage(DynamicDrawUsage);
    this.object.count = 0;
    this.object.frustumCulled = false;
    this.object.receiveShadow = true;
  }

  /** Adds quads for the wheels that touch the ground, from the wheel with the index `first`. */
  update(
    truck: Readonly<TruckState>,
    size: TruckTuning["body"],
    tick: number,
    first = 0
  ): void {
    this.uniforms.uNow.value = tick * DT;
    this.uniforms.uFadeSeconds.value = this.tuning.fadeSeconds;

    const { rotation, point, along, side } = this;
    const trails = this.trailsOf(truck.id);
    rotation.set(truck.rot.x, truck.rot.y, truck.rot.z, truck.rot.w);
    for (let i = first; i < trails.length; i++) {
      const trail = trails[i];
      const wheel = truck.wheels[i];
      if (!wheel.contact) {
        trail.active = false;
        continue;
      }
      point.set(
        i % 2 === 0 ? size.wheelX : -size.wheelX,
        size.wheelY - wheel.suspensionLength - size.wheelRadius,
        i < 2 ? size.wheelZ : -size.wheelZ
      );
      point.applyQuaternion(rotation).add(truck.pos);
      if (!trail.active) {
        trail.active = true;
        trail.end.copy(point);
        continue;
      }
      along.subVectors(point, trail.end);
      if (along.length() < this.tuning.segmentLength) continue;

      side.set(1, 0, 0).applyQuaternion(rotation);
      this.addQuad(trail.end, size.wheelWidth * this.tuning.widthShare);
      trail.end.copy(point);
    }
  }

  /** The next quads of this truck do not connect to the last ones. */
  stop(id: EntityId): void {
    const trails = this.trails.get(id);
    if (!trails) return;
    for (const trail of trails) trail.active = false;
  }

  clear(): void {
    this.trails.clear();
    this.next = 0;
    this.object.count = 0;
  }

  dispose(): void {
    this.geometry.dispose();
    this.object.dispose();
  }

  /** Writes a quad from `start` along `this.along`. */
  private addQuad(start: Readonly<Vector3>, width: number): void {
    const { along, side, normal, matrix, object, birth } = this;
    const index = this.next;
    // A slide moves the truck to its side, so the quad must use a side that is square to the path.
    normal.crossVectors(along, side).normalize();
    if (normal.y < 0.3) normal.set(0, 1, 0);
    side.crossVectors(normal, along).normalize().multiplyScalar(width);
    matrix.makeBasis(side, normal, along);
    matrix.setPosition(
      start.x + along.x / 2 + normal.x * LIFT,
      start.y + along.y / 2 + normal.y * LIFT,
      start.z + along.z / 2 + normal.z * LIFT
    );
    object.setMatrixAt(index, matrix);
    birth.setX(index, this.uniforms.uNow.value);

    object.instanceMatrix.needsUpdate = true;
    birth.needsUpdate = true;
    this.next = (index + 1) % MAX_QUADS;
    object.count = Math.max(object.count, index + 1);
  }

  private trailsOf(id: EntityId): WheelTrail[] {
    let trails = this.trails.get(id);
    if (!trails) {
      trails = Array.from({ length: 4 }, () => ({
        end: new Vector3(),
        active: false,
      }));
      this.trails.set(id, trails);
    }
    return trails;
  }

  private readonly extend = (
    shader: WebGLProgramParametersWithUniforms
  ): void => {
    Object.assign(shader.uniforms, this.uniforms);
    shader.vertexShader = `attribute float aBirth;
      varying float vBirth;
      ${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvBirth = aBirth;"
    );
    // AIDEV-NOTE: The pattern uses the grid of the camera, so that it stays on the ground when the camera moves.
    shader.fragmentShader = `uniform float uNow;
      uniform float uFadeSeconds;
      uniform vec2 uGridCell;
      varying float vBirth;
      ${bayer}
      ${shader.fragmentShader}`.replace(
      "#include <clipping_planes_fragment>",
      `#include <clipping_planes_fragment>
      float life = 1.0 - (uNow - vBirth) / uFadeSeconds;
      float coverage = ceil(life * 3.0) / 3.0;
      if (bayer4(gl_FragCoord.xy + uGridCell) >= coverage) discard;`
    );
  };
}
