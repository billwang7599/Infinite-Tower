/**
 * What grows underfoot in a fight: the lawn's own grass and colour where it grew, cropped below the ankle so feet and
 * tells stay in plain sight.
 */
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { TILE_M, type Rect, type Vec2, type WorldMap } from "@infinite-tower/shared";
import type { LawnShape } from "../../overworld/plants/grassForm.js";
import { lawnOf, PLANT_COST, type PlantCost } from "../../overworld/plants/kinds.js";
import { growGrass } from "../../overworld/plants/lawn.js";
import { plantAll, type Planted } from "../../overworld/plants/planted.js";
import { quality, type ByTier } from "../../quality.js";
import { tileLooksOf } from "../../regions/index.js";

/** The tallest anything grows where fighters stand (m). */
export const SHORT_COVER_M = 0.07;
/** Patches a square metre, and how wide one is (m). */
const PER_M2: ByTier<number> = { low: 1, medium: 4, high: 6, ultra: 7 };
const PATCH_M = 1.25;
/** It's seen from closer than a walk, over less ground: all of it stays to here, tiles. */
const REACH = { from: 9, to: 17, curve: 1 };

/** Finer than a lawn, more of it and upright: blades drawn this short would lie flat as slivers. */
const cropped = (s: LawnShape): LawnShape => ({ blades: s.blades * 2, segments: 2, width: s.width * 0.75, lean: 0.25, contrast: 0.6 });

export function* ringTurf(
  scene: Scene, map: WorldMap, at: Vec2, radius: number, put: (n: TransformNode) => void, root: TransformNode,
): Generator<void, Planted | null> {
  const x = Math.floor(at.x - radius), z = Math.floor(at.z - radius), side = Math.ceil(2 * radius) + 1;
  const area: Rect = { x, z, w: side, h: side }, own = quality.pick(PLANT_COST), shape = cropped(own.lawn.shape);
  const cost: PlantCost = { ...own, close: null, lawn: { perTile: quality.pick(PER_M2) * TILE_M ** 2, shape, reach: REACH } };
  const { lawn } = yield* growGrass(map, area, tileLooksOf(map), cost);
  const spots = lawn.filter((s) => Math.hypot(s.x - at.x, s.z - at.z) < radius);
  if (spots.length === 0) return null;
  for (const s of spots) {
    s.high = Math.min(s.high, SHORT_COVER_M / TILE_M);
    s.wide *= PATCH_M / TILE_M;
  }
  put(root);
  const planted = plantAll(scene, root, "grass-ring", lawnOf(shape), spots, area);
  planted.mesh.receiveShadows = true;
  return planted;
}
