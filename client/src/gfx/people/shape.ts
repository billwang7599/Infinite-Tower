/**
 * The solid shapes a sprite is made of: smooth tubes and shells through a few rings, as triangles. Each point keeps
 * where it is on its shape, `u` round it (0 its side's way, a quarter on toward `side` × `along`) and `v` along it,
 * so a drawing can put a fold, a stripe or a highlight on it.
 */
import { add, cross, dot, length, sub, times, unit, type Frame, type V3, placed, turned } from "./space.js";

export interface Shape {
  /** x, y, z per point. */
  points: Float32Array;
  normals: Float32Array;
  /** u, v per point. */
  uvs: Float32Array;
  triangles: Uint16Array;
}

/** One ring: its middle, half as wide as `w` across its side and `d` through (`back`: through the other way). */
export interface Ring {
  at: V3;
  w: number;
  d: number;
  back?: number;
  /** Only this much of the way round, from and to `u`: an open coat, a cape, the hair behind a face. All if none. */
  arc?: Arc;
}
export type Arc = readonly [from: number, to: number];

export interface TubeOptions {
  /** Points round it. */
  sides?: number;
  /** Rings drawn between each two given. */
  smooth?: number;
  /** Above 2 squares its section off. */
  square?: number;
}

const arcOf = (r: Ring): Arc => r.arc ?? [0, 1];

const spline = (a: number, b: number, c: number, d: number, t: number): number =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

function smoothed(rings: readonly Ring[], steps: number): Ring[] {
  const out: Ring[] = [], pick = (i: number) => rings[Math.max(0, Math.min(rings.length - 1, i))]!;
  const back = (r: Ring) => r.back ?? r.d;
  for (let i = 0; i < rings.length - 1; i++) {
    const [a, b, c, d] = [pick(i - 1), pick(i), pick(i + 1), pick(i + 2)];
    for (let s = 0; s < steps; s++) {
      const t = s / steps, on = (f: (r: Ring) => number) => spline(f(a), f(b), f(c), f(d), t);
      out.push({
        at: [on((r) => r.at[0]), on((r) => r.at[1]), on((r) => r.at[2])],
        w: Math.max(0, on((r) => r.w)), d: Math.max(0, on((r) => r.d)), back: Math.max(0, on(back)),
        ...(b.arc || c.arc ? { arc: [on((r) => arcOf(r)[0]), on((r) => arcOf(r)[1])] as const } : {}),
      });
    }
  }
  out.push(rings.at(-1)!);
  return out;
}

/** A tube through `rings`, its width across `side`; a ring of no width closes an end to a point. */
export function tube(rings: readonly Ring[], side: V3, options: TubeOptions = {}): Shape {
  const { sides = 14, smooth = 3, square = 2 } = options;
  const path = smooth > 1 ? smoothed(rings, smooth) : [...rings];
  const open = rings.some((r) => r.arc), rows = path.length, cols = sides + 1;
  const points = new Float32Array(rows * cols * 3), uvs = new Float32Array(rows * cols * 2);
  const lengths = [0];
  for (let i = 1; i < rows; i++) lengths.push(lengths[i - 1]! + length(sub(path[i]!.at, path[i - 1]!.at)));
  const whole = lengths.at(-1)! || 1;
  path.forEach((ring, row) => {
    const way = unit(sub(path[Math.min(rows - 1, row + 1)]!.at, path[Math.max(0, row - 1)]!.at));
    const front = unit(cross(side, way)), across = cross(way, front);
    const [from, to] = arcOf(ring);
    for (let col = 0; col < cols; col++) {
      const u = from + ((to - from) * col) / sides, turn = u * 2 * Math.PI;
      const round = (c: number) => Math.sign(c) * Math.abs(c) ** (2 / square);
      const s = round(Math.cos(turn)), f = round(Math.sin(turn));
      const p = add(ring.at, add(times(across, s * ring.w), times(front, f * (f > 0 ? ring.d : ring.back ?? ring.d))));
      points.set(p, (row * cols + col) * 3);
      uvs.set([u, lengths[row]! / whole], (row * cols + col) * 2);
    }
  });
  const triangles: number[] = [];
  for (let row = 0; row < rows - 1; row++) {
    for (let col = 0; col < sides; col++) {
      const a = row * cols + col, b = a + 1, c = a + cols, d = c + 1;
      triangles.push(a, c, b, b, c, d);
    }
  }
  // Open ends are closed flat, by a point in their middle.
  const caps: { ring: Ring; row: number; end: number }[] = [];
  if (!open) for (const [row, end] of [[0, -1], [rows - 1, 1]] as const) {
    if (path[row]!.w > 0.01) caps.push({ ring: path[row]!, row, end });
  }
  const shape = finish(points, uvs, triangles, rows, cols, !open);
  return caps.length === 0 ? shape : capped(shape, caps.map(({ ring, row, end }) => ({
    middle: ring.at, first: row * cols, count: sides,
    way: times(unit(sub(path[Math.min(rows - 1, row + 1)]!.at, path[Math.max(0, row - 1)]!.at)), end), v: end < 0 ? 0 : 1,
  })));
}

function finish(
  points: Float32Array, uvs: Float32Array, triangles: number[], rows: number, cols: number, closed: boolean,
): Shape {
  const at = (i: number): V3 => [points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!];
  const sums: V3[] = Array.from({ length: rows * cols }, () => [0, 0, 0]);
  for (let t = 0; t < triangles.length; t += 3) {
    const [a, b, c] = [triangles[t]!, triangles[t + 1]!, triangles[t + 2]!];
    const n = cross(sub(at(b), at(a)), sub(at(c), at(a)));
    for (const i of [a, b, c]) sums[i] = add(sums[i]!, n);
  }
  if (closed) for (let row = 0; row < rows; row++) {
    const a = row * cols, b = a + cols - 1, both = add(sums[a]!, sums[b]!);
    sums[a] = sums[b] = both;
  }
  const normals = new Float32Array(rows * cols * 3);
  sums.forEach((n, i) => normals.set(unit(n), i * 3));
  return { points, uvs, normals, triangles: Uint16Array.from(triangles) };
}

function capped(shape: Shape, caps: { middle: V3; first: number; count: number; way: V3; v: number }[]): Shape {
  const more = caps.reduce((n, cap) => n + cap.count + 2, 0), had = shape.points.length / 3;
  const grown = (from: Float32Array, per: number) => {
    const to = new Float32Array(from.length + more * per);
    to.set(from);
    return to;
  };
  const points = grown(shape.points, 3), normals = grown(shape.normals, 3), uvs = grown(shape.uvs, 2);
  const triangles = new Uint16Array(shape.triangles.length + caps.reduce((n, cap) => n + cap.count * 3, 0));
  triangles.set(shape.triangles);
  let next = had, t = shape.triangles.length;
  for (const { middle, first, count, way, v } of caps) {
    const start = next++;
    points.set(middle, start * 3);
    normals.set(way, start * 3);
    uvs.set([0.25, v], start * 2);
    for (let i = 0; i <= count; i++, next++) {
      points.set(shape.points.subarray((first + i) * 3, (first + i) * 3 + 3), next * 3);
      normals.set(way, next * 3);
      uvs.set([shape.uvs[(first + i) * 2]!, v], next * 2);
      if (i > 0) triangles.set([start, next - 1, next], t), t += 3;
    }
  }
  return { points, normals, uvs, triangles };
}

/** A ball, half as big as `half` each way in `f`. */
export function ball(f: Frame, at: V3, half: V3, sides = 14): Shape {
  const rings: Ring[] = [], steps = 9;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI, y = -Math.cos(a), r = Math.sin(a);
    rings.push({ at: placed(f, [at[0], at[1] + y * half[1], at[2]]), w: r * half[0], d: r * half[2] });
  }
  return tube(rings, f.x, { sides, smooth: 1 });
}

/** Rings given in a joint's own space, set where the joint is. */
export const ringsIn = (f: Frame, rings: readonly Ring[]): Ring[] => rings.map((r) => ({ ...r, at: placed(f, r.at) }));

/** Whether a direction runs mostly across `f`'s side. */
export const sideOf = (f: Frame, v: V3): number => dot(turned(f, [1, 0, 0]), v);
