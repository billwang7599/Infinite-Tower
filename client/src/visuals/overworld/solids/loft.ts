import { CELLS_ACROSS, smoothCellUV } from "../paint/atlas.js";
import { SMOOTH_ON } from "../smooth.js";
import type { Geo, V } from "./geo.js";

/**
 * A smooth skin through rings of points (each ring a closed loop, all the same length, in order along the shape),
 * shaded round: each corner's normal is the surface's own there, from its neighbours along and across, so folds and
 * limbs take real light and shade. `shade(i, j)` (0..1) picks where in `cell` each corner's colour comes from: across
 * the cell (s) runs from a raised surface to a deep crease, so a painter can gather dark and patina in the folds.
 */
export function loft(g: Geo, rings: readonly (readonly V[])[], cell: number, shade: (i: number, j: number) => number = () => 0): void {
  const n = rings[0]!.length, base = g.pos.length / 3;
  const centre = rings.map((ring) => ring.reduce<V>((c, p) => [c[0] + p[0] / n, c[1] + p[1] / n, c[2] + p[2] / n], [0, 0, 0]));
  for (let i = 0; i < rings.length; i++) {
    const before = rings[Math.max(0, i - 1)]!, after = rings[Math.min(rings.length - 1, i + 1)]!;
    for (let j = 0; j <= n; j++) {
      const k = j % n, p = rings[i]![k]!;
      const along = sub(after[k]!, before[k]!), round = sub(rings[i]![(k + 1) % n]!, rings[i]![(k + n - 1) % n]!);
      let nrm = unit(cross(round, along));
      // A ring shrunk to a point (a head's crown) has no "round": its normal points away from the shape's middle.
      if (Math.hypot(...cross(round, along)) < 1e-9) nrm = unit(sub(p, centre[i === 0 ? 1 : i - 1]!));
      if (dot(nrm, sub(p, centre[i]!)) < 0 && Math.hypot(...sub(p, centre[i]!)) > 1e-6) nrm = scale(nrm, -1);
      g.pos.push(...p);
      g.nrm.push(...nrm);
      g.uv.push(...cellUV(cell, 0.05 + 0.9 * clamp01(shade(i, k)), 0.05 + 0.9 * (i / Math.max(1, rings.length - 1))));
    }
  }
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let j = 0; j < n; j++) {
      const a = base + i * (n + 1) + j, b = a + n + 1;
      g.idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
}

/** A ring of `sides` points round the up axis at height y: radius r(angle), angle 0 facing -z (the statue's front). */
export function ringAt(x: number, y: number, z: number, sides: number, r: (angle: number) => [number, number]): V[] {
  return Array.from({ length: sides }, (_, j) => {
    const a = (j / sides) * Math.PI * 2, [rx, rz] = r(a);
    return [x + Math.sin(a) * rx, y, z - Math.cos(a) * rz];
  });
}

/** A round limb from `a` to `b`: rings across it, radius `r(f)` at f (0 at a, 1 at b); ends rounded off. */
export function limb(g: Geo, a: V, b: V, r: (f: number) => number, cell: number, sides = 10, steps = 4): void {
  const dir = unit(sub(b, a)), ref: V = Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const p = unit(cross(dir, ref)), q = cross(dir, p);
  const ring = (at: V, radius: number): V[] => Array.from({ length: sides }, (_, j) => {
    const t = (j / sides) * Math.PI * 2;
    return add(at, add(scale(p, Math.cos(t) * radius), scale(q, Math.sin(t) * radius)));
  });
  const length = Math.hypot(...sub(b, a)), rings: V[][] = [];
  const cap = (end: V, out: number, radius: number) => [0.8, 0.45, 0].map((k) => ring(add(end, scale(dir, out * radius * Math.sqrt(1 - k * k) * 0.8)), radius * k));
  rings.push(...cap(a, -1, r(0)).reverse());
  for (let s = 0; s <= steps; s++) rings.push(ring(add(a, scale(dir, (s / steps) * length)), r(s / steps)));
  rings.push(...cap(b, 1, r(1)));
  loft(g, rings, cell);
}

function cellUV(cell: number, s: number, t: number): [number, number] {
  if (SMOOTH_ON) return smoothCellUV(cell, s, t);
  const col = cell % CELLS_ACROSS, row = Math.floor(cell / CELLS_ACROSS);
  return [(col + s) / CELLS_ACROSS, 1 - (row + 1 - t) / CELLS_ACROSS];
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V): V => scale(a, 1 / (Math.hypot(...a) || 1));
