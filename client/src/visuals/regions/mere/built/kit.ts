import { Geo, type V } from "../../../overworld/solids/geo.js";

/** Pushes a shape over sideways by its height (tiles a tile up), its foot staying where and as flat as it was. */
export function lean(g: Geo, east: number, north: number): Geo {
  for (let k = 0; k < g.pos.length; k += 3) {
    const y = g.pos[k + 1]!;
    g.pos[k] = g.pos[k]! + y * east;
    g.pos[k + 2] = g.pos[k + 2]! + y * north;
  }
  return g;
}

/** Nothing of it below the ground it lies on. */
export function grounded(g: Geo): Geo {
  for (let k = 1; k < g.pos.length; k += 3) g.pos[k] = Math.max(0, g.pos[k]!);
  return g;
}

/** A flat slab standing east to west: `outline` (x, y), convex, from z0 to z1. */
export function slab(g: Geo, outline: readonly (readonly [number, number])[], z0: number, z1: number, cell: number, edge = cell): void {
  for (const [z, out] of [[z0, -1], [z1, 1]] as const) {
    g.face(outline.map(([x, y]): V => [x, y, z]), [0, 0, z], [1, 0, 0], [0, 1, 0], cell, [0, 0, out]);
  }
  const mid = outline.reduce((m, [x, y]) => [m[0] + x / outline.length, m[1] + y / outline.length] as const, [0, 0] as const);
  outline.forEach(([x, y], i) => {
    const [nx, ny] = outline[(i + 1) % outline.length]!, away = [(x + nx) / 2 - mid[0], (y + ny) / 2 - mid[1]] as const;
    const side = [ny - y, x - nx] as const, sign = side[0] * away[0] + side[1] * away[1] < 0 ? -1 : 1;
    g.quad([x, y, z0], [nx - x, ny - y, 0], [0, 0, z1 - z0], edge, [side[0] * sign, side[1] * sign, 0]);
  });
}
