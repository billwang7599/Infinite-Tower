/**
 * The far land's shapes (farLand.ts): a handful of triangles for a wall or a roof, all painted in vertex
 * colours, so a whole stretch of land is one mesh. Seen from fifty tiles off or more, that is all that shows.
 */
import type { Rect } from "@infinite-tower/shared";
import type { Rgb } from "../regions/palette.js";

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
