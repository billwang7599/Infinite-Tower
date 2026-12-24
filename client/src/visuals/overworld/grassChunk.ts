import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Rect, Vec2, WorldMap } from "@infinite-tower/shared";
import { OverworldActor, OverworldPos, type OverworldState } from "../../modes/overworld/components.js";
import type { LooksAt } from "../regions/tiles.js";
import { bladeMaterial } from "./bladeMaterial.js";
import { PIXEL_TUFT, SOFT_TUFT, TUFT, tuftGeometry } from "./bladeLook.js";
import { FLOOR_ON } from "./floorFlag.js";
import { growBlades, MATRIX_FLOATS } from "./blades.js";
import type { LandCost } from "./landTier.js";

const ROOM_LOW = new Vector3(-0.5, 0, -0.5), ROOM_HIGH = new Vector3(0.5, 0.2, 0.5);
const tufts = new Map<boolean, VertexData>();
const tuftFor = (soft: boolean) => {
  let t = tufts.get(soft);
  if (!t) tufts.set(soft, t = tuftGeometry(3, soft ? SOFT_TUFT : FLOOR_ON ? PIXEL_TUFT : TUFT));
  return t;
};

/**
 * A chunk's grass: one mesh of thin-instanced tufts per blade look (a draw call each), under `root`. Nothing on a tier
 * that draws no blades.
 */
export function* buildGrass(
  scene: Scene, map: WorldMap, chunk: Rect, looksAt: LooksAt, cost: LandCost, root: TransformNode,
): Generator<void, Mesh[]> {
  const meshes: Mesh[] = [];
  for (const [look, matrices] of yield* growBlades(map, chunk, looksAt, cost)) {
    const mesh = new Mesh(`grass-${chunk.x},${chunk.z}-${look.heightTiles}`, scene);
    tuftFor(!!look.soft).applyToMesh(mesh, false);
    mesh.material = bladeMaterial(scene, look);
    mesh.parent = root;
    mesh.isPickable = false;
    mesh.thinInstanceSetBuffer("matrix", matrices, MATRIX_FLOATS, true);
    // Wind and walkers move tips past where they stand: a little room, so a tuft at a chunk's edge isn't culled early.
    mesh.thinInstanceRefreshBoundingInfo(false, false, false);
    const box = mesh.getBoundingInfo();
    box.reConstruct(box.minimum.add(ROOM_LOW), box.maximum.add(ROOM_HIGH));
    mesh.doNotSyncBoundingInfo = true;
    mesh.freezeWorldMatrix();
    meshes.push(mesh);
  }
  return meshes;
}

/**
 * Where walkers stand, nearest the focus first, as x, z pairs into `out` (reused): the focus itself (the local player)
 * and up to `max` - 1 others on the overworld.
 */
export function walkerFeet(state: OverworldState, focus: Vec2, max: number, out: number[]): number[] {
  out.length = 0;
  if (max <= 0) return out;
  out.push(focus.x, focus.z);
  near.length = 0;
  for (const [, actor, pos] of state.world.query(OverworldActor, OverworldPos)) {
    if (actor.kind === "pile" || actor.kind === "trace") continue;
    const d = (pos.x - focus.x) ** 2 + (pos.z - focus.z) ** 2;
    if (d > 0.04 && d < NEAR_FEET_TILES ** 2) near.push({ x: pos.x, z: pos.z, d });
  }
  near.sort((a, b) => a.d - b.d);
  for (let i = 0; i < near.length && i < max - 1; i++) out.push(near[i]!.x, near[i]!.z);
  return out;
}

/** Walkers further than this from the player bend no grass that matters. */
const NEAR_FEET_TILES = 24;
const near: { x: number; z: number; d: number }[] = [];
