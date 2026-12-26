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
/**
 * Where soft grounds meet, a point takes the ground with the largest share of the square this far round it (tiles),
 * so a block of earth (a campfire's clearing) has round corners, not a square's; a lone tile still keeps its middle.
 */
export const ROUND_TILES = 0.55;
const RING = 2;
/** Laid with an edge of their own (a carved kerb, sawn boards): no other ground wanders or blurs over it, nor they out. */
const CRISP: ReadonlySet<TileKind | null> = new Set<TileKind | null>(["pad", "bridge"]);
const crispOf = (kind: TileKind | null) => (CRISP.has(kind) ? kind : null);

/** How far the border between two soft grounds has wandered at (x, z): the ground there is the one at (x + dx, z + dz). */
export const borderWander = (x: number, z: number): [number, number] => [
  (noiseAt(x * 0.9 + 3.3, z * 0.9) - 0.5) * 2 * WARP_TILES, (noiseAt(x * 0.9, z * 0.9 + 7.7) - 0.5) * 2 * WARP_TILES,
];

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
  // Tiles with one ground on them and all round them: nothing to round there, and it's most of them (this is read for
  // every sample, and slow painting holds a frame).
  const aloneIn = grounds.map((g, k) => {
    const i = k % gw, j = (k - i) / gw;
    if (i === 0 || j === 0 || i === gw - 1 || j === gh - 1) return false;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (grounds[k + dj * gw + di] !== g) return false;
    return true;
  });
  const hasCrisp = groundKinds.some((k) => CRISP.has(k));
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
  // Where only soft grounds are near, the tile whose ground has the largest share of the square ROUND_TILES round
  // (x, z) (its nearest tile standing for it); with a laid ground (stones, boards, the pad) in reach, just the tile
  // under the point, as before, so laid edges never move.
  // The answer goes in `rounded`; the scratch lists are kept (hot: four samples a pixel along every soft border).
  const rounded = { x: 0, z: 0 };
  const near: { ground: SmoothGround | null; share: number; x: number; z: number; far: number }[] =
    Array.from({ length: 9 }, () => ({ ground: null, share: 0, x: 0, z: 0, far: 0 }));
  const roundTile = (x: number, z: number): void => {
    const px = rounded.x = Math.floor(x), pz = rounded.z = Math.floor(z);
    if (aloneIn[at(px, pz)]) return;
    const r = ROUND_TILES, west = x - r, east = x + r, south = z - r, top = z + r;
    let n = 0;
    for (let i = Math.floor(west); i < east; i++) {
      const across = Math.min(east, i + 1) - Math.max(west, i);
      for (let j = Math.floor(south); j < top; j++) {
        const g = groundOf(i, j);
        if (!g || !SOFT_EVERYWHERE.has(g)) return;
        const share = across * (Math.min(top, j + 1) - Math.max(south, j)), dx = i + 0.5 - x, dz = j + 0.5 - z, far = dx * dx + dz * dz;
        let k = 0;
        while (k < n && near[k]!.ground !== g) k++;
        const e = near[k]!;
        if (k === n) { n++; e.ground = g; e.share = share; e.x = i; e.z = j; e.far = far; continue; }
        e.share += share;
        if (far < e.far) { e.x = i; e.z = j; e.far = far; }
      }
    }
    let best = near[0]!;
    for (let k = 1; k < n; k++) if (near[k]!.share > best.share) best = near[k]!;
    rounded.x = best.x; rounded.z = best.z;
  };

  // The one ground on every tile a soft sample round (x, z) could take, or null where there are more.
  const groundRound = (x: number, z: number): SmoothGround | null => {
    const r = ROUND_TILES + SOFT_TILES, g = groundOf(Math.floor(x), Math.floor(z));
    if (aloneIn[at(Math.floor(x), Math.floor(z))]) return g;
    for (let i = Math.floor(x - r); i < x + r; i++) for (let j = Math.floor(z - r); j < z + r; j++) if (groundOf(i, j) !== g) return null;
    return g;
  };

  // Which ground a sample at (wx, wz) takes, and the tile it stands for. `homeX`, `homeZ`: the pixel's own tile. A
  // sample never crosses a crisp ground's edge either way, so the pad's carved lines and its edge stay so (four offset
  // samples drew each line four times, and smeared stone and grass).
  interface Pick { g: SmoothGround; tx: number; tz: number }
  const pick = (
    into: Pick, wx: number, wz: number, warpX: number, warpZ: number, home: SmoothGround, homeX: number, homeZ: number,
  ): void => {
    let tx = Math.floor(wx), tz = Math.floor(wz);
    if (hasCrisp && crispOf(groundKindOf(tx, tz)) !== crispOf(groundKindOf(homeX, homeZ))) { tx = homeX; tz = homeZ; }
    let g = groundOf(tx, tz) ?? home;
    if (warpX || warpZ) {
      roundTile(wx + warpX, wz + warpZ);
      const { x: mx, z: mz } = rounded, moved = groundOf(mx, mz);
      if (moved && moved !== g && (SOFT_EVERYWHERE.has(moved) || SOFT_EVERYWHERE.has(g))
        && !(hasCrisp && (CRISP.has(groundKindOf(mx, mz)) || CRISP.has(groundKindOf(tx, tz))))) {
        g = moved; tx = mx; tz = mz;
      }
    }
    into.g = g; into.tx = tx; into.tz = tz;
  };
  // Adds the picked ground's colour at (wx, wz). `shares`: near a border, each place's share, from its own grounds.
  const add = ({ g, tx, tz }: Pick, wx: number, wz: number, shares: ThemeShare[] | null): void => {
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
  const grassHere = SMOOTH_GROUND_SETS[theme].grass;
  const alone: Pick = { g: grassHere, tx: 0, tz: 0 };
  const picks: Pick[] = SAMPLES.map(() => ({ ...alone }));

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
        const wx = chunk.x + (pxi + 0.5) / pxPerTile, home = groundOf(tx, tz) ?? grassHere;
        const shares = cell.border ? themeShares(map, wx, wz) : null;
        out[0] = out[1] = out[2] = 0;
        if (cell.soft) {
          const [warpX, warpZ] = borderWander(wx, wz);
          // One ground at all four samples: nothing to soften, so one does, as inside a tile.
          let one: SmoothGround | null = CRISP.has(groundKindOf(tx, tz)) ? home : groundRound(wx + warpX, wz + warpZ);
          if (!one || groundOf(Math.floor(wx), Math.floor(wz)) !== one) {
            for (let k = 0; k < 4; k++) {
              pick(picks[k]!, wx + SAMPLES[k]![0] * SOFT_TILES, wz + SAMPLES[k]![1] * SOFT_TILES, warpX, warpZ, home, tx, tz);
            }
            const [a, b, c, d] = picks as [Pick, Pick, Pick, Pick];
            one = a.g === b.g && a.g === c.g && a.g === d.g ? a.g : null;
          }
          if (one) {
            // Its own tile where that has this ground, for a ground laid by the tile.
            const own = one === home;
            alone.g = one; alone.tx = own ? tx : picks[0]!.tx; alone.tz = own ? tz : picks[0]!.tz;
            add(alone, wx, wz, shares);
          } else {
            for (let k = 0; k < 4; k++) add(picks[k]!, wx + SAMPLES[k]![0] * SOFT_TILES, wz + SAMPLES[k]![1] * SOFT_TILES, shares);
            out[0] /= 4; out[1] /= 4; out[2] /= 4;
          }
        } else {
          pick(alone, wx, wz, 0, 0, home, tx, tz);
          add(alone, wx, wz, shares);
        }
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
