import { Geo, type V } from "../buildings.js";
import { SMOOTH_ON } from "../smooth.js";

/** Where one prop's shape goes in its chunk: at (x, y, z), turned `yaw` radians about the up axis, scaled evenly. */
export interface Placing { x: number; y: number; z: number; yaw: number; scale: number }

/**
 * Appends `shape` to `into`, turned, scaled and moved: a chunk's props become one mesh, one draw (and one shadow
 * draw) however many there are.
 */
export function bake(into: Geo, shape: Geo, at: Placing): void {
  const c = Math.cos(at.yaw), s = Math.sin(at.yaw), base = into.pos.length / 3;
  for (let k = 0; k < shape.pos.length; k += 3) {
    const x = shape.pos[k]! * at.scale, y = shape.pos[k + 1]! * at.scale, z = shape.pos[k + 2]! * at.scale;
    into.pos.push(at.x + x * c + z * s, at.y + y, at.z - x * s + z * c);
    const nx = shape.nrm[k]!, nz = shape.nrm[k + 2]!;
    into.nrm.push(nx * c + nz * s, shape.nrm[k + 1]!, -nx * s + nz * c);
  }
  into.uv.push(...shape.uv);
  for (const i of shape.idx) into.idx.push(base + i);
}

const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V): V => mul(a, 1 / (Math.hypot(...a) || 1));

/** A square beam from `a` to `b`, `w` across: its picture's width runs along it, as wood's grain. */
export function beam(g: Geo, a: V, b: V, w: number, cell: number, ends = true): void {
  const along = sub(b, a), dir = unit(along);
  const ref: V = Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = mul(unit(cross(dir, ref)), w / 2), v = mul(unit(cross(dir, u)), w / 2);
  const sides: [V, V][] = [[u, v], [v, mul(u, -1)], [mul(u, -1), mul(v, -1)], [mul(v, -1), u]];
  for (const [out, side] of sides) {
    const o = sub(add(a, out), side);
    g.quad(o, along, mul(side, 2), cell, out);
  }
  if (!ends) return;
  for (const [at, out] of [[a, mul(dir, -1)], [b, dir]] as const) {
    g.quad(sub(sub(at, u), v), mul(u, 2), mul(v, 2), cell, out);
  }
}

/** A round thing (a wheel, a drum) of `sides` sides about the axis through `at` along `axis`, `half` each way. */
export function drum(g: Geo, at: V, axis: V, r: number, half: number, sides: number, rim: number, face: number): void {
  const n = unit(axis), ref: V = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const p = unit(cross(n, ref)), q = cross(n, p);
  const ring = (end: number) => Array.from({ length: sides }, (_, i): V => {
    const a = (i / sides) * Math.PI * 2;
    return add(add(at, mul(n, end * half)), add(mul(p, Math.cos(a) * r), mul(q, Math.sin(a) * r)));
  });
  const front = ring(1), back = ring(-1);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides, mid = (i + 0.5) / sides * Math.PI * 2;
    const out = add(mul(p, Math.cos(mid)), mul(q, Math.sin(mid)));
    g.poly([back[i]!, back[j]!, front[j]!, front[i]!], [[0, 0], [0.25, 0], [0.25, 0.25], [0, 0.25]], rim, out);
  }
  const st = (i: number): [number, number] => {
    const a = (i / sides) * Math.PI * 2;
    return [0.5 + Math.cos(a) * 0.25, 0.5 + Math.sin(a) * 0.25];
  };
  g.poly(front, front.map((_, i) => st(i)), face, n);
  g.poly([...back].reverse(), back.map((_, i) => st(sides - 1 - i)), face, mul(n, -1));
}

/** A frustum of `sides` flat sides round the up axis at (x, z): r0 at y0 to r1 at y1, at the atlas's density. */
export function cone(g: Geo, x: number, z: number, sides: number, r0: number, y0: number, r1: number, y1: number, cell: number): void {
  if (!SMOOTH_ON) { coneFaces(g, x, z, sides, r0, y0, r1, y1, cell); return; }
  // The smooth look: rounder, and shaded round (each corner's normal the cone's own there).
  const slope = (r0 - r1) / Math.max(0.01, y1 - y0);
  g.normalAt = (p) => unit([p[0] - x, slope * Math.max(0.01, Math.hypot(p[0] - x, p[2] - z)), p[2] - z]);
  try {
    coneFaces(g, x, z, Math.max(sides, 18), r0, y0, r1, y1, cell);
  } finally {
    g.normalAt = null;
  }
}

function coneFaces(g: Geo, x: number, z: number, sides: number, r0: number, y0: number, r1: number, y1: number, cell: number): void {
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2, b = ((i + 1) / sides) * Math.PI * 2, mid = (a + b) / 2;
    const at = (ang: number, r: number, y: number): V => [x + Math.cos(ang) * r, y, z + Math.sin(ang) * r];
    const pts = [at(a, r0, y0), at(b, r0, y0), at(b, r1, y1), at(a, r1, y1)];
    const u = unit(sub(pts[1]!, pts[0]!)), up = sub(pts[3]!, pts[0]!);
    const v = unit(sub(up, mul(u, up[0] * u[0] + up[1] * u[1] + up[2] * u[2])));
    const out: V = [Math.cos(mid), (r0 - r1) / Math.max(0.01, y1 - y0), Math.sin(mid)];
    if (r1 < 1e-4) g.poly([pts[0]!, pts[1]!, pts[2]!], [[0, 0], [0.25, 0], [0.125, 0.25]], cell, out);
    else g.face(pts, pts[0]!, u, v, cell, out);
  }
}

export { Geo, type V };
