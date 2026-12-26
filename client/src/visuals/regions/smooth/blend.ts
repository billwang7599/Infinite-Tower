import { distToRect, type Theme, type WorldMap } from "@infinite-tower/shared";
import { noiseAt } from "../../overworld/paint/field.js";
import { smoothstep } from "../../overworld/paint/noise.js";

/**
 * Where two places meet, the smooth ground turns from one's painting to the other's over a few tiles, along a border
 * that wanders with the noise, so walking between regions never crosses a line. Tiles; a point's share of each look
 * comes from how much nearer it is to that look's regions than to the next look's.
 */
export const BLEND_TILES = 3;
/** How far the half-way line strays either side of the regions' straight border. */
const WANDER_TILES = 1.6;

export interface ThemeShare { theme: Theme; share: number }

function nearestTwo(map: Pick<WorldMap, "regions">, x: number, z: number): [Theme, number, Theme | null, number] {
  const dist = new Map<Theme, number>();
  for (const r of map.regions) dist.set(r.theme, Math.min(dist.get(r.theme) ?? Infinity, distToRect(r.area, x, z)));
  let a: Theme | null = null, da = Infinity, b: Theme | null = null, db = Infinity;
  for (const [t, d] of dist) {
    if (d < da) { b = a; db = da; a = t; da = d; } else if (d < db) { b = t; db = d; }
  }
  return [a!, da, b, db];
}

/** Each look's share of the ground at (x, z): one entry deep inside a place, two near a border. */
export function themeShares(map: Pick<WorldMap, "regions">, x: number, z: number): ThemeShare[] {
  const [a, da, b, db] = nearestTwo(map, x, z);
  if (b === null || db - da > BLEND_TILES + WANDER_TILES) return [{ theme: a, share: 1 }];
  // Ordered by name, so the wander pushes the same way from either side and the shares meet at the line.
  const [first, second, dFirst, dSecond] = a < b ? [a, b, da, db] : [b, a, db, da];
  const wander = (noiseAt(x * 0.11 + 2.7, z * 0.11 + 9.1) - 0.5) * 2 * WANDER_TILES;
  const firstShare = smoothstep(-BLEND_TILES, BLEND_TILES, dSecond - dFirst + wander);
  if (firstShare >= 1) return [{ theme: first, share: 1 }];
  if (firstShare <= 0) return [{ theme: second, share: 1 }];
  return [{ theme: first, share: firstShare }, { theme: second, share: 1 - firstShare }];
}

/** Whether any point of tile (tx, tz) can take another look's share. */
export function nearBorder(map: Pick<WorldMap, "regions">, tx: number, tz: number): boolean {
  const [, da, b, db] = nearestTwo(map, tx + 0.5, tz + 0.5);
  return b !== null && db - da <= BLEND_TILES + WANDER_TILES + 1.5;
}
