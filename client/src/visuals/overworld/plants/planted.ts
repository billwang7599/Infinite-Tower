import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Rect, Vec3 } from "@infinite-tower/shared";
import type { Rgb } from "../../regions/palette.js";
import { applyForm, type Form } from "./form.js";
import { LAND_KIND, plantMaterial } from "./plantMaterial.js";
import { countSeen, eyeToRect } from "./thinning.js";

/** One plant (or one patch of grass) standing somewhere: its ground's own colour, and how far off it's gone by. */
export interface PlantSpot {
  x: number; y: number; z: number; yaw: number;
  /** Across, and up: × its form's own size. */
  wide: number; high: number;
  land: Rgb;
  gone: number;
}

/** Plants of one form in one patch of land, drawn at once. */
export interface Planted {
  mesh: Mesh;
  /** Draws only those still seen from `eye`; for each frame. */
  frame(eye: Vec3): void;
}

/** Wind and walkers carry tips past where they stand: a little room, so a plant at the edge isn't culled early. */
const ROOM_TILES = 0.35;

/** `name` starts "grass-": left out of the scene's depth (post/depth.ts), as every small plant is. */
export function plantAll(scene: Scene, root: TransformNode, name: string, form: Form, spots: PlantSpot[], area: Rect): Planted {
  spots.sort((a, b) => b.gone - a.gone);
  const n = spots.length, matrices = new Float32Array(16 * n), land = new Float32Array(4 * n), gone = new Float32Array(n);
  let top = 0, low = Infinity;
  spots.forEach((s, i) => {
    const c = Math.cos(s.yaw) * s.wide, k = Math.sin(s.yaw) * s.wide;
    matrices.set([c, 0, -k, 0, 0, s.high, 0, 0, k, 0, c, 0, s.x, s.y, s.z, 1], 16 * i);
    land.set([s.land[0], s.land[1], s.land[2], s.gone], 4 * i);
    gone[i] = s.gone;
    top = Math.max(top, s.y + form.height * s.high);
    low = Math.min(low, s.y);
  });
  const mesh = new Mesh(name, scene);
  applyForm(mesh, form);
  mesh.material = plantMaterial(scene);
  mesh.parent = root;
  mesh.isPickable = false;
  // Its box is set by hand below; measuring every plant would hold a frame.
  mesh.doNotSyncBoundingInfo = true;
  mesh.thinInstanceSetBuffer("matrix", matrices, 16, true);
  mesh.thinInstanceSetBuffer(LAND_KIND, land, 4, true);
  const side = form.reach + ROOM_TILES;
  mesh.getBoundingInfo().reConstruct(
    new Vector3(area.x - side, low - 0.05, area.z - side), new Vector3(area.x + area.w + side, top + 0.1, area.z + area.h + side), mesh.computeWorldMatrix(true));
  mesh.freezeWorldMatrix();
  return {
    mesh,
    frame(eye) {
      const seen = countSeen(gone, eyeToRect(eye, area));
      mesh.isVisible = seen > 0;
      if (seen > 0 && mesh.thinInstanceCount !== seen) mesh.thinInstanceCount = seen;
    },
  };
}
