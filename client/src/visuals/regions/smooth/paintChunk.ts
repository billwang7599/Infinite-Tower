import { regionAt, tileAt, type Rect, type Theme, type TileKind, type WorldMap } from "@infinite-tower/shared";
import { noiseAt } from "../../overworld/paint/field.js";
import { groundKind } from "../tiles.js";
import { nearBorder, themeShares, type ThemeShare } from "./blend.js";
import type { GroundSpot, SmoothGround } from "./grounds.js";
import { SMOOTH_GROUND_SETS, SOFT_EVERYWHERE } from "./themes.js";
import { contactOf, darkness, type Contact } from "./contact.js";

/**
 * A chunk's ground in the smooth look, painted point by point at `pxPerTile` (row 0 at the chunk's north edge):
 * - where soft grounds meet (grass, earth, the bed), the border wanders with the noise and is softened over a few
 *   samples, so a path's edge is an irregular, painted line instead of the tiles' square one;
 * - laid grounds (stones, boards, the pad) keep their tiles' edges, the stones running on across them;
 * - things that stand on the ground darken it softly at their foot, cool, the sky's shade (contact.ts);
 * - each point takes its own place's grounds, and near a border between places both, blended (blend.ts).
 * A generator: it yields every row, so building a chunk never holds a frame.
 */
const WARP_TILES = 0.42;
/** The soft border's half-width, tiles: the spread of the four samples taken across it. */
const SOFT_TILES = 0.07;
const SAMPLES = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;
const RING = 2;


export function* paintSmoothChunk(
  px: Uint8ClampedArray, pxPerTile: number, map: WorldMap, chunk: Rect, theme: Theme, contact = true,
): Generator<void, void> {
  const x0 = chunk.x - RING, z0 = chunk.z - RING, gw = chunk.w + 2 * RING, gh = chunk.h + 2 * RING;
  const grounds: (SmoothGround | null)[] = [], groundKinds: (TileKind | null)[] = [];
  for (let j = 0; j < gh; j++) {
    for (let i = 0; i < gw; i++) {
      const k = groundKind(map, x0 + i, z0 + j);
      groundKinds.push(k);
      grounds.push(k ? SMOOTH_GROUND_SETS[regionAt(map, x0 + i + 0.5, z0 + j + 0.5).theme][k] : null);
    }
  }
  const at = (x: number, z: number) => {
    const i = x - x0, j = z - z0;
    return i < 0 || j < 0 || i >= gw || j >= gh ? -1 : j * gw + i;
  };
  const groundOf = (x: number, z: number) => { const k = at(x, z); return k < 0 ? null : grounds[k]!; };
  const groundKindOf = (x: number, z: number) => { const k = at(x, z); return k < 0 ? null : groundKinds[k]!; };
  const kinds = new Map<number, TileKind | null>();
  const kindAt = (x: number, z: number) => {
    const key = x * 65536 + z;
    if (!kinds.has(key)) kinds.set(key, tileAt(map, x + 0.5, z + 0.5));
    return kinds.get(key)!;
  };
  const spot: GroundSpot = { tx: 0, tz: 0, kindAt, theme };
  const W = chunk.w * pxPerTile, north = chunk.z + chunk.h;
  const out: [number, number, number] = [0, 0, 0];

  // One sample: the ground at (wx, wz) (`warped`: the point moved by the noise, for soft borders) at the point itself.
  // `shares`: near a border, each place's share, painted from its own grounds for the tile's kind.
  // `homeX`, `homeZ`: the pixel's own tile. A sample never crosses the pad's edge either way, so the pad's carved
  // lines and its edge stay crisp (four offset samples drew each line four times, and smeared stone and grass).
  const sample = (
    wx: number, wz: number, warpX: number, warpZ: number, home: SmoothGround, shares: ThemeShare[] | null,
    homeX: number, homeZ: number,
  ) => {
    let tx = Math.floor(wx), tz = Math.floor(wz);
    if ((groundKindOf(tx, tz) === "pad") !== (groundKindOf(homeX, homeZ) === "pad")) { tx = homeX; tz = homeZ; }
    let g = groundOf(tx, tz) ?? home;
    const mx = Math.floor(wx + warpX), mz = Math.floor(wz + warpZ), moved = groundOf(mx, mz);
    if (moved && moved !== g && (SOFT_EVERYWHERE.has(moved) || SOFT_EVERYWHERE.has(g))
      && groundKindOf(mx, mz) !== "pad" && groundKindOf(tx, tz) !== "pad") {
      g = moved; tx = mx; tz = mz;
    }
    spot.tx = tx; spot.tz = tz;
    const kind = groundKindOf(tx, tz);
    if (!shares || !kind) {
      const c = g(wx, -wz, spot);
      out[0] += c[0]; out[1] += c[1]; out[2] += c[2];
      return;
    }
    for (const { theme: t, share } of shares) {
      spot.theme = t;
      const c = SMOOTH_GROUND_SETS[t][kind](wx, -wz, spot);
      out[0] += c[0] * share; out[1] += c[1] * share; out[2] += c[2] * share;
    }
    spot.theme = theme;
  };

  for (let tj = 0; tj < chunk.h; tj++) {
    const tz = north - 1 - tj;
    const rows: { soft: boolean; border: boolean; contacts: Contact[] }[] = [];
    for (let ti = 0; ti < chunk.w; ti++) {
      const tx = chunk.x + ti, here = groundOf(tx, tz);
      let soft = false;
      for (let dz = -1; dz <= 1 && !soft; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const n = groundOf(tx + dx, tz + dz);
          if (n && here && n !== here && (SOFT_EVERYWHERE.has(n) || SOFT_EVERYWHERE.has(here))) { soft = true; break; }
        }
      }
      rows.push({ soft, border: nearBorder(map, tx, tz), contacts: contact ? contactOf(map, kindAt, tx, tz) : [] });
    }
    for (let py = tj * pxPerTile; py < (tj + 1) * pxPerTile; py++) {
      const wz = north - (py + 0.5) / pxPerTile;
      for (let pxi = 0; pxi < W; pxi++) {
        const ti = Math.floor(pxi / pxPerTile), cell = rows[ti]!, tx = chunk.x + ti;
        const wx = chunk.x + (pxi + 0.5) / pxPerTile, home = groundOf(tx, tz) ?? SMOOTH_GROUND_SETS[theme].grass;
        const shares = cell.border ? themeShares(map, wx, wz) : null;
        out[0] = out[1] = out[2] = 0;
        if (cell.soft) {
          const warpX = (noiseAt(wx * 0.9 + 3.3, wz * 0.9) - 0.5) * 2 * WARP_TILES;
          const warpZ = (noiseAt(wx * 0.9, wz * 0.9 + 7.7) - 0.5) * 2 * WARP_TILES;
          if (groundKindOf(tx, tz) === "pad") sample(wx, wz, 0, 0, home, shares, tx, tz);
          else {
            for (const [sx, sz] of SAMPLES) sample(wx + sx * SOFT_TILES, wz + sz * SOFT_TILES, warpX, warpZ, home, shares, tx, tz);
            out[0] /= 4; out[1] /= 4; out[2] /= 4;
          }
        } else sample(wx, wz, 0, 0, home, shares, tx, tz);
        let r = out[0], g = out[1], b = out[2];
        if (cell.contacts.length > 0) {
          const k = darkness(cell.contacts, wx, wz);
          if (k > 0) { r *= 1 - k * 0.3; g *= 1 - k * 0.25; b *= 1 - k * 0.14; }
        }
        const o = (py * W + pxi) * 4;
        px[o] = r * 255; px[o + 1] = g * 255; px[o + 2] = b * 255; px[o + 3] = 255;
      }
      yield;
    }
  }
}
