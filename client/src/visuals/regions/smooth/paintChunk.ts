import { tileAt, type Rect, type Theme, type TileKind, type WorldMap } from "@infinite-tower/shared";
import { noiseAt } from "../../overworld/paint/field.js";
import { groundKind } from "../tiles.js";
import { SMOOTH_GROUNDS, SOFT_GROUNDS, type GroundSpot, type SmoothGround } from "./grounds.js";
import { contactOf, darkness, type Contact } from "./contact.js";

/**
 * A chunk's ground in the smooth look, painted point by point at `pxPerTile` (row 0 at the chunk's north edge):
 * - where soft grounds meet (grass, earth, the bed), the border wanders with the noise and is softened over a few
 *   samples, so a path's edge is an irregular, painted line instead of the tiles' square one;
 * - laid grounds (stones, boards, the pad) keep their tiles' edges, the stones running on across them;
 * - things that stand on the ground darken it softly at their foot, cool, the sky's shade (contact.ts).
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
  const grounds: (SmoothGround | null)[] = [];
  for (let j = 0; j < gh; j++) {
    for (let i = 0; i < gw; i++) {
      const k = groundKind(map, x0 + i, z0 + j);
      grounds.push(k ? SMOOTH_GROUNDS[k] : null);
    }
  }
  const groundOf = (x: number, z: number) => {
    const i = x - x0, j = z - z0;
    return i < 0 || j < 0 || i >= gw || j >= gh ? null : grounds[j * gw + i]!;
  };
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
  const sample = (wx: number, wz: number, warpX: number, warpZ: number, home: SmoothGround) => {
    let tx = Math.floor(wx), tz = Math.floor(wz), g = groundOf(tx, tz) ?? home;
    const mx = Math.floor(wx + warpX), mz = Math.floor(wz + warpZ), moved = groundOf(mx, mz);
    if (moved && moved !== g && (SOFT_GROUNDS.has(moved) || SOFT_GROUNDS.has(g)) && moved !== SMOOTH_GROUNDS.pad
      && g !== SMOOTH_GROUNDS.pad) {
      g = moved; tx = mx; tz = mz;
    }
    spot.tx = tx; spot.tz = tz;
    const c = g(wx, -wz, spot);
    out[0] += c[0]; out[1] += c[1]; out[2] += c[2];
  };

  for (let tj = 0; tj < chunk.h; tj++) {
    const tz = north - 1 - tj;
    const rows: { soft: boolean; contacts: Contact[] }[] = [];
    for (let ti = 0; ti < chunk.w; ti++) {
      const tx = chunk.x + ti, here = groundOf(tx, tz);
      let soft = false;
      for (let dz = -1; dz <= 1 && !soft; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const n = groundOf(tx + dx, tz + dz);
          if (n && here && n !== here && (SOFT_GROUNDS.has(n) || SOFT_GROUNDS.has(here))) { soft = true; break; }
        }
      }
      rows.push({ soft, contacts: contact ? contactOf(map, kindAt, tx, tz) : [] });
    }
    for (let py = tj * pxPerTile; py < (tj + 1) * pxPerTile; py++) {
      const wz = north - (py + 0.5) / pxPerTile;
      for (let pxi = 0; pxi < W; pxi++) {
        const ti = Math.floor(pxi / pxPerTile), cell = rows[ti]!, tx = chunk.x + ti;
        const wx = chunk.x + (pxi + 0.5) / pxPerTile, home = groundOf(tx, tz) ?? SMOOTH_GROUNDS.grass;
        out[0] = out[1] = out[2] = 0;
        if (cell.soft) {
          const warpX = (noiseAt(wx * 0.9 + 3.3, wz * 0.9) - 0.5) * 2 * WARP_TILES;
          const warpZ = (noiseAt(wx * 0.9, wz * 0.9 + 7.7) - 0.5) * 2 * WARP_TILES;
          for (const [sx, sz] of SAMPLES) sample(wx + sx * SOFT_TILES, wz + sz * SOFT_TILES, warpX, warpZ, home);
          out[0] /= 4; out[1] /= 4; out[2] /= 4;
        } else sample(wx, wz, 0, 0, home);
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
