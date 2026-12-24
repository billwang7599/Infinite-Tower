/**
 * Trees far off, each a picture of itself turned to the eye (treeShader.ts FAR_VERTEX): two triangles a tree, a whole
 * stretch of woods one mesh that never changes. Near you they fold to nothing, where the forest draws the trees whole.
 */
import type { Material } from "@babylonjs/core/Materials/material.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { BoundingInfo } from "@babylonjs/core/Culling/boundingInfo.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { PropSpot } from "../models/place.js";
import { FAR_CELLS, FAR_GRID } from "./farCells.js";
import type { TreeName } from "./treeCatalog.js";

export interface PlacedTree { name: TreeName; spot: PropSpot }

type FarName = keyof typeof FAR_CELLS;
export const hasFar = (name: TreeName): name is FarName & TreeName => name in FAR_CELLS;

/** Kept off a picture's neighbours in the sheet, as a share of its side. */
const INSET = 1 / 256;

/** `normals`: each corner's place on its picture, across and up from the root, and the picture's side, in tiles. */
export function farTreeShape(trees: readonly PlacedTree[]) {
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (const { name, spot: { x, y = 0, z, scale, yaw } } of trees) {
    if (!hasFar(name)) continue;
    const { column, row, spanM } = FAR_CELLS[name], side = spanM * scale, first = positions.length / 3;
    // Half of them the other way round, so a line of one kind isn't one picture over and over.
    const flip = Math.sin(yaw) < 0;
    for (const [cx, cy] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
      positions.push(x, y, z);
      normals.push((cx - 0.5) * side, cy * side, side);
      const u = INSET + (flip ? 1 - cx : cx) * (1 - 2 * INSET), v = INSET + (1 - cy) * (1 - 2 * INSET);
      uvs.push((column + u) / FAR_GRID.columns, (row + v) / FAR_GRID.rows);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  return { positions, normals, uvs, indices };
}

/** Null with none to draw. */
export function farTreesMesh(scene: Scene, name: string, material: Material, trees: readonly PlacedTree[]): Mesh | null {
  const shape = farTreeShape(trees);
  if (shape.indices.length === 0) return null;
  const mesh = new Mesh(name, scene), data = new VertexData();
  Object.assign(data, shape);
  data.applyToMesh(mesh);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.receiveShadows = false;
  mesh.freezeWorldMatrix();
  // The mesh itself is only the trees' roots: its box has to hold the pictures.
  const lo = new Vector3(Infinity, Infinity, Infinity), hi = new Vector3(-Infinity, -Infinity, -Infinity);
  for (let i = 0; i < shape.positions.length; i += 3) {
    const [x, y, z] = [shape.positions[i]!, shape.positions[i + 1]!, shape.positions[i + 2]!], side = shape.normals[i + 2]!;
    lo.minimizeInPlaceFromFloats(x - side / 2, y, z - side / 2);
    hi.maximizeInPlaceFromFloats(x + side / 2, y + side, z + side / 2);
  }
  mesh.setBoundingInfo(new BoundingInfo(lo, hi));
  mesh.doNotSyncBoundingInfo = true;
  return mesh;
}
