import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Rect } from "@infinite-tower/shared";
import type { GrownFoot } from "../tuftShade.js";
import { floraOf, lawnOf, standOf, type FloraKind, type PlantCost } from "./kinds.js";
import type { Growth } from "./lawn.js";
import { plantAll, type Planted, type PlantSpot } from "./planted.js";

export interface ChunkPlants { grass: Growth; flora: Map<FloraKind, PlantSpot[]> }

/** A chunk's plants as meshes under `root`, one a form (the close lawn one a cell), a mesh between yields. */
export function* plantChunk(scene: Scene, root: TransformNode, chunk: Rect, plants: ChunkPlants, cost: PlantCost): Generator<void, Planted[]> {
  const out: Planted[] = [], at = `${chunk.x},${chunk.z}`, { grass, flora } = plants;
  if (grass.lawn.length) out.push(plantAll(scene, root, `grass-lawn-${at}`, lawnOf(cost.lawn.shape), grass.lawn, chunk));
  yield;
  for (const { cell, spots } of grass.close) {
    if (spots.length) out.push(plantAll(scene, root, `grass-close-${cell.x},${cell.z}`, lawnOf(cost.close!.shape), spots, cell));
    yield;
  }
  for (const [kind, spots] of grass.stands) {
    if (spots.length) out.push(plantAll(scene, root, `grass-${kind}-${at}`, standOf(kind, cost.stand.segments), spots, chunk));
    yield;
  }
  for (const [kind, spots] of flora) {
    out.push(plantAll(scene, root, `grass-${kind}-${at}`, floraOf(kind), spots, chunk));
    yield;
  }
  return out;
}

/** Broad enough to shade the ground; the shade of the rest would lie about as spots once they're out of sight. */
const BROAD = ["bush", "berryBush", "fern"] as const satisfies FloraKind[];

/** The feet whose shade the ground is painted with. */
export function* feetOf({ grass, flora }: ChunkPlants, cost: PlantCost): Generator<GrownFoot> {
  for (const [kind, spots] of grass.stands) {
    const { height } = standOf(kind, cost.stand.segments);
    for (const s of spots) yield { x: s.x, z: s.z, height: s.high * height };
  }
  for (const kind of BROAD) {
    const { height } = floraOf(kind);
    for (const s of flora.get(kind) ?? []) yield { x: s.x, z: s.z, height: s.high * height };
  }
}
