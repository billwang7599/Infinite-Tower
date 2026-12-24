/**
 * The far land's shapes (farLand.ts): a handful of triangles for a tree, a wall or a roof, all painted in vertex
 * colours, so a whole stretch of land is one mesh. Seen from fifty tiles off or more, that is all that shows.
 */
import type { Rect } from "@infinite-tower/shared";
import { scaleRgb, type Rgb } from "../regions/palette.js";

export interface Shape { positions: number[]; normals: number[]; colors: number[]; indices: number[] }

export const emptyShape = (): Shape => ({ positions: [], normals: [], colors: [], indices: [] });

type P = readonly [number, number, number];

export function vertex(s: Shape, at: P, normal: P, c: Rgb): number {
  s.positions.push(...at);
  s.normals.push(...normal);
  s.colors.push(c[0], c[1], c[2], 1);
  return s.positions.length / 3 - 1;
}

/** A flat face through its corners, turned toward `normal` whichever way round they come. */
function face(s: Shape, corners: readonly P[], normal: P, c: Rgb): void {
  const [a, b, d] = corners as [P, P, P], k = corners.map((p) => vertex(s, p, normal, c));
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]] as const;
  const turned = (u[1] * v[2] - u[2] * v[1]) * normal[0] + (u[2] * v[0] - u[0] * v[2]) * normal[1]
    + (u[0] * v[1] - u[1] * v[0]) * normal[2] > 0;
  // Babylon's front faces run clockwise.
  for (let i = 2; i < k.length; i++) s.indices.push(k[0]!, ...(turned ? [k[i]!, k[i - 1]!] : [k[i - 1]!, k[i]!]));
}

export function addBox(s: Shape, { x, z, w, h }: Rect, fromY: number, topY: number, side: Rgb, top: Rgb): void {
  const x1 = x + w, z1 = z + h;
  face(s, [[x, topY, z], [x1, topY, z], [x1, topY, z1], [x, topY, z1]], [0, 1, 0], top);
  face(s, [[x, fromY, z], [x1, fromY, z], [x1, topY, z], [x, topY, z]], [0, 0, -1], side);
  face(s, [[x, fromY, z1], [x1, fromY, z1], [x1, topY, z1], [x, topY, z1]], [0, 0, 1], side);
  face(s, [[x, fromY, z], [x, fromY, z1], [x, topY, z1], [x, topY, z]], [-1, 0, 0], side);
  face(s, [[x1, fromY, z], [x1, fromY, z1], [x1, topY, z1], [x1, topY, z]], [1, 0, 0], side);
}

/** A pitched roof over `rect`, its ridge along x or z, and the walls' gables under it. */
export function addRoof(s: Shape, rect: Rect, ridge: "x" | "z", eaveY: number, topY: number, roof: Rgb, wall: Rgb): void {
  const long = ridge === "x" ? rect.w : rect.h, half = (ridge === "x" ? rect.h : rect.w) / 2;
  const at = (l: number, up: number, across: number): P => (ridge === "x"
    ? [rect.x + l, up, rect.z + half + across] : [rect.x + half + across, up, rect.z + l]);
  const way = (l: number, up: number, across: number): P => (ridge === "x" ? [l, up, across] : [across, up, l]);
  const rise = topY - eaveY, n = Math.hypot(rise, half) || 1;
  for (const side of [-1, 1]) {
    face(s, [at(0, eaveY, side * half), at(long, eaveY, side * half), at(long, topY, 0), at(0, topY, 0)],
      way(0, half / n, (side * rise) / n), roof);
    const end = side < 0 ? 0 : long;
    face(s, [at(end, eaveY, -half), at(end, eaveY, half), at(end, topY, 0)], way(side, 0, 0), wall);
  }
}

const ROUND = 6;

/** Rings of points round an upright middle, each `[radius, height, normal's rise, shade]`, joined into a skin. */
function lathe(s: Shape, at: P, rings: readonly (readonly [number, number, number, number])[], c: Rgb, turn: number): void {
  const first = s.positions.length / 3;
  for (const [r, up, rise, shade] of rings) {
    for (let i = 0; i < ROUND; i++) {
      const a = turn + (i / ROUND) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), flat = Math.sqrt(1 - rise * rise);
      vertex(s, [at[0] + dx * r, at[1] + up, at[2] + dz * r], [dx * flat, rise, dz * flat], scaleRgb(c, shade));
    }
  }
  for (let k = 0; k + 1 < rings.length; k++) {
    for (let i = 0; i < ROUND; i++) {
      const a = first + k * ROUND + i, b = first + k * ROUND + ((i + 1) % ROUND);
      s.indices.push(a, b, a + ROUND, b, b + ROUND, a + ROUND);
    }
  }
}

export interface FarTree { x: number; y: number; z: number; halfWidth: number; height: number; turn: number }

/** A round-crowned tree: its trunk to a third of its height, then a flattened ball. */
export function addRoundTree(s: Shape, t: FarTree, leaves: Rgb, bark: Rgb): void {
  const at: P = [t.x, t.y, t.z], r = t.halfWidth, from = t.height * 0.36, up = t.height - from;
  lathe(s, at, [[r * 0.17, 0, 0, 1], [r * 0.13, from + 0.1, 0, 0.8]], bark, t.turn);
  lathe(s, at, [
    [r * 0.45, from, -0.85, 0.66], [r * 0.98, from + up * 0.3, -0.1, 0.86], [r * 0.86, from + up * 0.68, 0.55, 1], [r * 0.12, t.height, 0.98, 1.06],
  ], leaves, t.turn);
}

/** A pine: two skirts, one over the other, down to a stub of trunk. */
export function addPine(s: Shape, t: FarTree, needles: Rgb, bark: Rgb): void {
  const at: P = [t.x, t.y, t.z], r = t.halfWidth, h = t.height;
  lathe(s, at, [[r * 0.16, 0, 0, 1], [r * 0.14, h * 0.2, 0, 0.8]], bark, t.turn);
  lathe(s, at, [[r, h * 0.13, 0.25, 0.72], [r * 0.32, h * 0.58, 0.4, 0.95]], needles, t.turn);
  lathe(s, at, [[r * 0.72, h * 0.46, 0.25, 0.84], [r * 0.03, h, 0.5, 1.08]], needles, t.turn + 0.5);
}

/** A bare tree: a leaning trunk and little else. */
export function addDeadTree(s: Shape, t: FarTree, bark: Rgb): void {
  lathe(s, [t.x, t.y, t.z], [[t.halfWidth * 0.2, 0, 0, 0.8], [t.halfWidth * 0.1, t.height * 0.6, 0.2, 1], [0.01, t.height, 0.4, 1]], bark, t.turn);
}
