import { TILES, type TileKind } from "@infinite-tower/shared";
import { PX_PER_TILE } from "../../gfx/grid.js";

/**
 * A chunk's painted ground, finished once when it's built (nothing to pay while playing):
 * - soft edges: where two soft grounds meet (grass, earth, gravel, stone), each frays a few pixels into the other in a
 *   dither, instead of a ruled line;
 * - no ambient occlusion: a tile-wide square of shade round anything solid doubled the real shadow, so the contact
 *   shade is the light's alone (post/ao.ts, and the sun's shadow);
 * - bounce: stone and earth beside a lawn take a faint green from it.
 */
export const FINISH = {
  blendPx: 4,
  /** Share of pixels taken from the neighbour right at the edge. */
  blendAtEdge: 0.5,
  aoReachTiles: 0.7,
  aoStrength: 0,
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
  const blendTo = new Array<FinishTile | null>(4);
  for (let j = 0; j < hTiles; j++) {
    for (let i = 0; i < wTiles; i++) {
      const here = at(i, j);
      // What touches this tile: neighbours that occlude, lawns beside a bare tile, other soft grounds to fray into.
      let occluders = 0, lawns = 0, blends = 0;
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          const n = at(i + di, j + dj);
          if (n.occludes) occluders++;
          if (n.lawn && !here.lawn) lawns++;
        }
      }
      const sides = [at(i - 1, j), at(i + 1, j), at(i, j - 1), at(i, j + 1)] as const;
      for (let k = 0; k < 4; k++) {
        const n = sides[k]!;
        blendTo[k] = here.soft && n.soft && n.ground !== here.ground ? n : null;
        if (blendTo[k]) blends++;
      }
      if (!occluders && !lawns && !blends) continue;
      for (let y = j * T; y < (j + 1) * T; y++) {
        const fy = (y - j * T + 0.5) / T;
        for (let x = i * T; x < (i + 1) * T; x++) {
          const fx = (x - i * T + 0.5) / T, o = (y * W + x) * 4;
          let from = o;
          if (blends) {
            const d0 = fx * T, d1 = (1 - fx) * T, d2 = fy * T, d3 = (1 - fy) * T;
            let best = FINISH.blendPx, side = -1;
            if (blendTo[0] && d0 < best) { best = d0; side = 0; }
            if (blendTo[1] && d1 < best) { best = d1; side = 1; }
            if (blendTo[2] && d2 < best) { best = d2; side = 2; }
            if (blendTo[3] && d3 < best) { best = d3; side = 3; }
            if (side >= 0 && hash(worldPx.x + x, worldPx.y + y) < FINISH.blendAtEdge * (1 - best / FINISH.blendPx) ** 1.5) {
              // The pixel mirrored across the edge, inside the neighbour (kept as is past the canvas).
              const mx = side === 0 ? 2 * i * T - 1 - x : side === 1 ? 2 * (i + 1) * T - 1 - x : x;
              const my = side === 2 ? 2 * j * T - 1 - y : side === 3 ? 2 * (j + 1) * T - 1 - y : y;
              if (mx >= 0 && mx < W && my >= 0 && my < H) from = (my * W + mx) * 4;
            }
          }
          let r = src[from]!, g = src[from + 1]!, b = src[from + 2]!;
          if (occluders || lawns) {
            let occluded = 9, lawn = 9;
            for (let dj = -1; dj <= 1; dj++) {
              const dy = dj < 0 ? fy : dj > 0 ? 1 - fy : 0;
              for (let di = -1; di <= 1; di++) {
                const n = at(i + di, j + dj);
                if (!n.occludes && !(n.lawn && lawns)) continue;
                const dx = di < 0 ? fx : di > 0 ? 1 - fx : 0, d2 = dx * dx + dy * dy;
                if (n.occludes && d2 < occluded) occluded = d2;
                if (n.lawn && d2 < lawn) lawn = d2;
              }
            }
            if (occluded < FINISH.aoReachTiles ** 2) {
              const t = Math.sqrt(occluded) / FINISH.aoReachTiles, k = 1 - FINISH.aoStrength * (1 - t * t * (3 - 2 * t));
              r *= k; g *= k; b *= k;
            }
            if (lawns && lawn < FINISH.bounceReachTiles ** 2) {
              const k = 1 - Math.sqrt(lawn) / FINISH.bounceReachTiles;
              r *= 1 + (FINISH.bounce[0] - 1) * k; g *= 1 + (FINISH.bounce[1] - 1) * k; b *= 1 + (FINISH.bounce[2] - 1) * k;
            }
          }
          px[o] = r; px[o + 1] = g; px[o + 2] = b;
        }
      }
    }
    yield;
  }
}
