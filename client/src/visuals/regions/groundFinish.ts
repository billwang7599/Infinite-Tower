import { TILES, type TileKind } from "@infinite-tower/shared";
import { PX_PER_TILE } from "../../gfx/grid.js";

/**
 * A chunk's painted ground, finished once when it's built (nothing to pay while playing):
 * - soft edges: where two soft grounds meet (grass, earth, gravel, stone), each frays a few pixels into the other in a
 *   dither, instead of a ruled line;
 * - ambient occlusion: darker at the foot of walls, rocks, trees and stalls, fading out within a tile;
 * - bounce: stone and earth beside a lawn take a faint green from it.
 */
export const FINISH = {
  blendPx: 4,
  /** Share of pixels taken from the neighbour right at the edge. */
  blendAtEdge: 0.5,
  aoReachTiles: 0.7,
  aoStrength: 0.34,
  bounceReachTiles: 0.6,
  bounce: [0.985, 1.035, 0.965] as const,
};

/** Grounds that never fray: their edges are drawn on purpose (the pad's rune, a bridge's rail, tall grass, carpet). */
const CRISP = new Set<TileKind>(["pad", "bridge", "tallGrass", "carpet", "marble", "water"]);

export interface FinishTile {
  /** Its ground painter: two tiles fray into each other only when these differ. */
  ground: unknown;
  soft: boolean;
  occludes: boolean;
  lawn: boolean;
}

export function finishTile(kind: TileKind | null, ground: unknown, lawn: boolean): FinishTile {
  if (!kind) return { ground: null, soft: false, occludes: false, lawn: false };
  const solid = TILES[kind].solid;
  return { ground, soft: !solid && !CRISP.has(kind), occludes: solid && kind !== "water", lawn };
}

const hash = (x: number, y: number) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/**
 * Finishes `px` (RGBA, `wTiles` x `hTiles` tiles, row 0 at the north edge) in place. `tile(i, j)` is the tile i east and
 * j south of the north-west one, from -1 to the size (the ring round the chunk is read, never written). `worldPx`: where
 * the chunk's north-west pixel sits in the world's pixel grid, so dithers line up across chunks. A generator: it yields
 * every few rows, so building a chunk never holds a frame.
 */
export function* finishGround(
  px: Uint8ClampedArray, wTiles: number, hTiles: number, tile: (i: number, j: number) => FinishTile,
  worldPx: { x: number; y: number },
): Generator<void, void> {
  const T = PX_PER_TILE, W = wTiles * T, H = hTiles * T, stride = wTiles + 2;
  const tiles: FinishTile[] = [];
  for (let j = -1; j <= hTiles; j++) for (let i = -1; i <= wTiles; i++) tiles.push(tile(i, j));
  const at = (i: number, j: number) => tiles[(j + 1) * stride + i + 1]!;
  const src = px.slice();
  for (let y = 0; y < H; y++) {
    const j = Math.floor(y / T), fy = (y % T + 0.5) / T;
    for (let x = 0; x < W; x++) {
      const i = Math.floor(x / T), fx = (x % T + 0.5) / T, here = at(i, j);
      const o = (y * W + x) * 4;
      let from = -1;
      if (here.soft) {
        // The nearest side whose neighbour is another soft ground.
        const sides: [number, number, number][] = [[fx * T, -1, 0], [(1 - fx) * T, 1, 0], [fy * T, 0, -1], [(1 - fy) * T, 0, 1]];
        let best = Infinity, bi = 0, bj = 0;
        for (const [d, di, dj] of sides) {
          const n = at(i + di, j + dj);
          if (d < best && d < FINISH.blendPx && n.soft && n.ground !== here.ground) { best = d; bi = di; bj = dj; }
        }
        if (best < Infinity) {
          const share = FINISH.blendAtEdge * (1 - best / FINISH.blendPx) ** 1.5;
          if (hash(worldPx.x + x, worldPx.y + y) < share) {
            // The pixel mirrored across the edge, inside the neighbour (always inside this chunk's canvas, or kept).
            const mx = bi === 0 ? x : bi < 0 ? 2 * i * T - 1 - x : 2 * (i + 1) * T - 1 - x;
            const my = bj === 0 ? y : bj < 0 ? 2 * j * T - 1 - y : 2 * (j + 1) * T - 1 - y;
            if (mx >= 0 && mx < W && my >= 0 && my < H) from = (my * W + mx) * 4;
          }
        }
      }
      let r = src[from >= 0 ? from : o]!, g = src[(from >= 0 ? from : o) + 1]!, b = src[(from >= 0 ? from : o) + 2]!;
      let occluded = Infinity, lawn = Infinity;
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          const n = at(i + di, j + dj);
          if (!n.occludes && !n.lawn) continue;
          const dx = di < 0 ? fx : di > 0 ? 1 - fx : 0, dy = dj < 0 ? fy : dj > 0 ? 1 - fy : 0;
          const d = Math.hypot(dx, dy);
          if (n.occludes) occluded = Math.min(occluded, d);
          if (n.lawn) lawn = Math.min(lawn, d);
        }
      }
      if (occluded < FINISH.aoReachTiles) {
        const t = occluded / FINISH.aoReachTiles, k = 1 - FINISH.aoStrength * (1 - t * t * (3 - 2 * t));
        r *= k; g *= k; b *= k;
      }
      if (!here.lawn && lawn < FINISH.bounceReachTiles) {
        const k = 1 - lawn / FINISH.bounceReachTiles;
        r *= 1 + (FINISH.bounce[0] - 1) * k; g *= 1 + (FINISH.bounce[1] - 1) * k; b *= 1 + (FINISH.bounce[2] - 1) * k;
      }
      px[o] = r; px[o + 1] = g; px[o + 2] = b;
    }
    if (y % 32 === 31) yield;
  }
}
