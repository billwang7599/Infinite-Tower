import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { Scene } from "@babylonjs/core/scene.js";

/**
 * A closed surface from rings of points, each ring `sides` points round (the first not repeated). Its normals are
 * smooth all round: the ring's seam shares them, and each end's cap has points of its own, so the cel light's bands
 * run on unbroken where pieces used to show a crease. An end ring of zero size closes to a point.
 */
export interface RingSurface { positions: number[]; normals: number[]; indices: number[]; uvs: number[] }

export function ringSurface(rings: readonly (readonly number[])[], sides: number, uRepeat = 1): RingSurface {
  const ring = sides + 1, positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  rings.forEach((r, i) => {
    for (let k = 0; k <= sides; k++) {
      const j = (k % sides) * 3;
      positions.push(r[j]!, r[j + 1]!, r[j + 2]!);
      uvs.push((k / sides) * uRepeat, i / Math.max(1, rings.length - 1));
    }
  });
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let k = 0; k < sides; k++) {
      const a = i * ring + k, b = a + ring;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  // The seam's two copies, and a ring shrunk to a point, take one normal.
  for (let i = 0; i < rings.length; i++) {
    const a = i * ring * 3, b = (i * ring + sides) * 3;
    for (let c = 0; c < 3; c++) normals[a + c] = normals[b + c] = (normals[a + c]! + normals[b + c]!) / 2;
    if (spanOf(rings[i]!) < 1e-6) {
      const sum = [0, 0, 0];
      for (let k = 0; k < sides; k++) for (let c = 0; c < 3; c++) sum[c]! += normals[(i * ring + k) * 3 + c]!;
      const n = Math.hypot(...sum) || 1;
      for (let k = 0; k <= sides; k++) for (let c = 0; c < 3; c++) normals[(i * ring + k) * 3 + c] = sum[c]! / n;
    }
    normalizeRing(normals, i * ring, ring);
  }
  // Flat caps on ends that don't close to a point, on points of their own.
  for (const [end, up] of [[0, false], [rings.length - 1, true]] as const) {
    const r = rings[end]!;
    if (spanOf(r) < 1e-6) continue;
    const middle = [0, 0, 0];
    for (let k = 0; k < sides; k++) for (let c = 0; c < 3; c++) middle[c]! += r[k * 3 + c]! / sides;
    const other = rings[up ? end - 1 : end + 1]!, away = [0, 0, 0];
    for (let k = 0; k < sides; k++) for (let c = 0; c < 3; c++) away[c]! += (middle[c]! - other[k * 3 + c]! / 1) / sides;
    const len = Math.hypot(...away) || 1, n = away.map((x) => x / len);
    const centre = positions.length / 3;
    positions.push(...middle);
    normals.push(...n);
    uvs.push(0.5, up ? 1 : 0);
    for (let k = 0; k <= sides; k++) {
      const j = (k % sides) * 3;
      positions.push(r[j]!, r[j + 1]!, r[j + 2]!);
      normals.push(...n);
      uvs.push(k / sides, up ? 1 : 0);
    }
    for (let k = 0; k < sides; k++) {
      const a = centre + 1 + k;
      if (up) indices.push(centre, a + 1, a);
      else indices.push(centre, a, a + 1);
    }
  }
  return { positions, normals, indices, uvs };
}

function spanOf(r: readonly number[]): number {
  let s = 0;
  for (let k = 3; k < r.length; k += 3) s = Math.max(s, Math.hypot(r[k]! - r[0]!, r[k + 1]! - r[1]!, r[k + 2]! - r[2]!));
  return s;
}

function normalizeRing(normals: number[], from: number, count: number): void {
  for (let v = from; v < from + count; v++) {
    const l = Math.hypot(normals[v * 3]!, normals[v * 3 + 1]!, normals[v * 3 + 2]!) || 1;
    for (let c = 0; c < 3; c++) normals[v * 3 + c]! /= l;
  }
}

export function ringMesh(scene: Scene, name: string, s: RingSurface): Mesh {
  const mesh = new Mesh(name, scene);
  Object.assign(new VertexData(), s).applyToMesh(mesh);
  return mesh;
}
