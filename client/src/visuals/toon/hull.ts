import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";

/** Points nearer than this (m) are one corner. */
const WELD_M = 1e-5;

/**
 * The normals an outline hull is pushed along: at a corner split between faces (a box's edges) every copy takes the
 * faces' average, so the pushed hull stays closed. Where they cancel out (a sheet's two sides), each keeps its own.
 */
export function hullNormals(positions: ArrayLike<number>, normals: ArrayLike<number>): Float32Array {
  const count = positions.length / 3, sums = new Map<string, [number, number, number]>(), keys: string[] = [];
  for (let v = 0; v < count; v++) {
    const key = [0, 1, 2].map((i) => Math.round(positions[v * 3 + i]! / WELD_M)).join(",");
    keys.push(key);
    const sum = sums.get(key) ?? [0, 0, 0];
    for (let i = 0; i < 3; i++) sum[i]! += normals[v * 3 + i]!;
    sums.set(key, sum);
  }
  const out = new Float32Array(count * 3);
  for (let v = 0; v < count; v++) {
    const [x, y, z] = sums.get(keys[v]!)!, length = Math.hypot(x, y, z);
    for (let i = 0; i < 3; i++) {
      out[v * 3 + i] = length > 1e-4 ? [x, y, z][i]! / length : normals[v * 3 + i]!;
    }
  }
  return out;
}

export const HULL_SUFFIX = "-outline";

/** A mesh whose shape was changed (a bow's limbs, bent as it's drawn) takes its outline hull, if it has one, with it. */
export function refitHull(mesh: Mesh): void {
  const hull = mesh.getChildMeshes(true).find((c) => c.name === `${mesh.name}${HULL_SUFFIX}`);
  const positions = mesh.getVerticesData("position"), normals = mesh.getVerticesData("normal");
  if (!hull || !positions || !normals) return;
  hull.updateVerticesData("position", positions);
  hull.updateVerticesData("normal", hullNormals(positions, normals));
}
