/**
 * How near a point is to a mesh's actual surface (its triangles), in world space: for the lens fade, where a part's box
 * is too loose (a long, tapered snout turned across the view). Low-poly parts only; no allocation per call.
 */
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { Vec3 } from "@infinite-tower/shared";

interface Shape { pos: ArrayLike<number>; idx: ArrayLike<number> }
const shapes = new WeakMap<AbstractMesh, Shape | null>();
const w = new Float64Array(9);

function shapeOf(mesh: AbstractMesh): Shape | null {
  let s = shapes.get(mesh);
  if (s === undefined) {
    const pos = mesh.getVerticesData("position"), idx = mesh.getIndices();
    s = pos && idx && idx.length >= 3 ? { pos, idx } : null;
    shapes.set(mesh, s);
  }
  return s;
}

/** Squared distance from p to the triangle a b c (Ericson, Real-Time Collision Detection 5.1.5). */
export function toTriangle2(p: Vec3, t: ArrayLike<number>): number {
  const ax = t[0]!, ay = t[1]!, az = t[2]!;
  const abx = t[3]! - ax, aby = t[4]! - ay, abz = t[5]! - az;
  const acx = t[6]! - ax, acy = t[7]! - ay, acz = t[8]! - az;
  const apx = p.x - ax, apy = p.y - ay, apz = p.z - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  const at = (u: number, v: number) => {
    const x = apx - abx * u - acx * v, y = apy - aby * u - acy * v, z = apz - abz * u - acz * v;
    return x * x + y * y + z * z;
  };
  if (d1 <= 0 && d2 <= 0) return at(0, 0);
  const bpx = apx - abx, bpy = apy - aby, bpz = apz - abz;
  const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) return at(1, 0);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return at(d1 / (d1 - d3), 0);
  const cpx = apx - acx, cpy = apy - acy, cpz = apz - acz;
  const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) return at(0, 1);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return at(0, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const k = (d4 - d3) / (d4 - d3 + (d5 - d6));
    return at(1 - k, k);
  }
  const sum = va + vb + vc;
  // A degenerate triangle (a sphere's pole): its corners, which its neighbours' edges already cover.
  if (!(Math.abs(sum) > 1e-18)) return Math.min(at(0, 0), at(1, 0), at(0, 1));
  return at(vb / sum, vc / sum);
}

/** How far p is from the mesh's surface (its world matrix as last computed); null if it has no triangles. */
export function toSurface(p: Vec3, mesh: AbstractMesh): number | null {
  const s = shapeOf(mesh);
  if (!s) return null;
  const m = mesh.getWorldMatrix().m, { pos, idx } = s;
  let best = Infinity;
  for (let i = 0; i + 2 < idx.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const v = idx[i + k]! * 3, x = pos[v]!, y = pos[v + 1]!, z = pos[v + 2]!;
      w[k * 3] = x * m[0]! + y * m[4]! + z * m[8]! + m[12]!;
      w[k * 3 + 1] = x * m[1]! + y * m[5]! + z * m[9]! + m[13]!;
      w[k * 3 + 2] = x * m[2]! + y * m[6]! + z * m[10]! + m[14]!;
    }
    const d = toTriangle2(p, w);
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}
