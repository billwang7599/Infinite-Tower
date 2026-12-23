import { CreateBoxVertexData } from "@babylonjs/core/Meshes/Builders/boxBuilder.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";

type V3 = [number, number, number];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** +1 if Babylon's own box winds its front faces counter-clockwise about the outward normal, else -1. */
let windingOf: number | null = null;
function winding(): number {
  if (windingOf !== null) return windingOf;
  const b = CreateBoxVertexData({ size: 1 });
  const p = b.positions!, i = b.indices!;
  const at = (k: number): V3 => [p[3 * i[k]!]!, p[3 * i[k]! + 1]!, p[3 * i[k]! + 2]!];
  const [a, c, d] = [at(0), at(1), at(2)];
  const centre: V3 = [(a[0] + c[0] + d[0]) / 3, (a[1] + c[1] + d[1]) / 3, (a[2] + c[2] + d[2]) / 3];
  windingOf = dot(cross(sub(c, a), sub(d, a)), centre) > 0 ? 1 : -1;
  return windingOf;
}

/**
 * A box w × h × d centred on the origin with every edge cut at 45° by `bevel` metres, flat-shaded: six faces, twelve
 * edge strips and eight corner triangles. The cut edges catch light and outline softly, so cut stone reads as
 * dressed blocks rather than raw cubes; its triangles stay few (44).
 */
export function bevelBoxData(w: number, h: number, d: number, bevel: number): VertexData {
  const half: V3 = [w / 2, h / 2, d / 2];
  const e = Math.min(bevel, ...half.map((x) => x * 0.45));
  /** The corner at signs s, pulled in by the bevel on every axis but `on`. */
  const P = (s: V3, on: number): V3 => s.map((sg, k) => sg * (k === on ? half[k]! : half[k]! - e)) as V3;
  const polys: V3[][] = [];
  const signs = [1, -1] as const;
  for (let ax = 0; ax < 3; ax++) {
    const [u, v] = [(ax + 1) % 3, (ax + 2) % 3];
    for (const sa of signs) {
      const at = (su: number, sv: number): V3 => { const s: V3 = [0, 0, 0]; s[ax] = sa; s[u] = su; s[v] = sv; return s; };
      polys.push([P(at(1, 1), ax), P(at(1, -1), ax), P(at(-1, -1), ax), P(at(-1, 1), ax)]);
      // The edge strip between this face and axis u's, running along v.
      for (const su of signs) polys.push([P(at(su, -1), ax), P(at(su, -1), u), P(at(su, 1), u), P(at(su, 1), ax)]);
    }
  }
  for (const sx of signs) for (const sy of signs) for (const sz of signs) {
    const s: V3 = [sx, sy, sz];
    polys.push([P(s, 0), P(s, 1), P(s, 2)]);
  }
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  const wind = winding();
  for (const poly of polys) {
    const centre = poly.reduce<V3>((c, p) => [c[0] + p[0] / poly.length, c[1] + p[1] / poly.length, c[2] + p[2] / poly.length], [0, 0, 0]);
    const n = norm(cross(sub(poly[1]!, poly[0]!), sub(poly[2]!, poly[0]!)));
    const outward = dot(n, centre) > 0;
    const ring = outward === (wind > 0) ? poly : [...poly].reverse();
    const face = outward ? n : ([-n[0], -n[1], -n[2]] as V3);
    const base = positions.length / 3;
    for (const p of ring) { positions.push(...p); normals.push(...face); }
    for (let k = 1; k + 1 < ring.length; k++) indices.push(base, base + k, base + k + 1);
  }
  const data = new VertexData();
  data.positions = positions;
  data.normals = normals;
  data.indices = indices;
  return data;
}
