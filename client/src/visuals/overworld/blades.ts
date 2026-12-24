import { seededRandom, tileAt, type Rect, type WorldMap } from "@infinite-tower/shared";
import type { BladeLook } from "../regions/blades.js";
import type { LooksAt } from "../regions/tiles.js";
import { bareKeep, distToBare, driftAt, driftHeight, standHeight, standKeep } from "./drifts.js";
import type { LandCost } from "./landTier.js";

/** Floats a thin instance's matrix takes. */
export const MATRIX_FLOATS = 16;
/** Near a tile without blades, tufts thin out over this much of the tile, so lawns end softly. */
const EDGE_TILES = 0.3;
/** At the very edge this share of tufts is kept; it rises to all of them at EDGE_TILES in. */
const EDGE_KEEP = 0.25;
/** A tuft's height is its look's tallest, times this give or take. */
const HEIGHT_RANGE = [0.55, 1] as const;

const tileRandom = (x: number, z: number) => seededRandom(9 + x * 7919 + z * 104729);

/**
 * Every grass tuft in a chunk, as thin-instance matrices (turned about y, scaled, standing on the ground), one array per
 * blade look. Seeded by tile, so a chunk built again grows the same grass.
 */
export function bladeSpots(map: WorldMap, chunk: Rect, looksAt: LooksAt, cost: LandCost): Map<BladeLook, Float32Array> {
  const job = growBlades(map, chunk, looksAt, cost);
  for (;;) {
    const step = job.next();
    if (step.done) return step.value;
  }
}

/** Bare ground within this many tiles thins a smooth lawn (drifts.ts). */
const BARE_REACH = 2;

/**
 * bladeSpots a few columns at a time, yielding between, so building a chunk never holds a frame. The smooth look's
 * short grass grows in drifts and thins toward bare ground (drifts.ts); tall grass and the pixel look grow evenly.
 */
export function* growBlades(
  map: WorldMap, chunk: Rect, looksAt: LooksAt, cost: LandCost,
): Generator<void, Map<BladeLook, Float32Array>> {
  const lists = new Map<BladeLook, number[]>();
  if (cost.tuftsPerTile <= 0) return new Map();
  const bladesAt = (x: number, z: number): BladeLook | undefined => {
    const kind = tileAt(map, x + 0.5, z + 0.5);
    return kind ? looksAt(x, z)[kind].blades : undefined;
  };
  for (let x = chunk.x; x < chunk.x + chunk.w; x++) {
    for (let z = chunk.z; z < chunk.z + chunk.h; z++) {
      const look = bladesAt(x, z);
      if (!look) continue;
      const open = { w: !!bladesAt(x - 1, z), e: !!bladesAt(x + 1, z), s: !!bladesAt(x, z - 1), n: !!bladesAt(x, z + 1) };
      const rand = tileRandom(x, z);
      const drifts = !!look.soft && !look.tall, stand = !!look.soft && look.tall;
      const drift = drifts ? driftAt(x + 0.5, z + 0.5) : 1;
      // A lawn thins toward bare ground; a stand of tall grass thins and shortens toward its own edge.
      const bare: number[] = [];
      if (drifts || stand) {
        for (let dz = -BARE_REACH; dz <= BARE_REACH; dz++) {
          for (let dx = -BARE_REACH; dx <= BARE_REACH; dx++) {
            const n = (dx || dz) ? bladesAt(x + dx, z + dz) : look;
            if (drifts ? !n : n?.tall !== true) bare.push(x + dx, z + dz);
          }
        }
      }
      const perTile = (look.tall ? cost.tallTuftsPerTile : cost.tuftsPerTile) * look.density * drift;
      const count = Math.floor(perTile) + (rand() < perTile % 1 ? 1 : 0);
      let list = lists.get(look);
      if (!list) lists.set(look, list = []);
      for (let i = 0; i < count; i++) {
        const fx = rand(), fz = rand(), yaw = rand() * Math.PI * 2, h = rand(), keep = rand();
        const inside = drifts || stand ? distToBare(x + fx, z + fz, bare) : 0;
        if (keep > (drifts ? bareKeep(inside) : stand ? standKeep(inside) : edgeKeep(fx, fz, open))) continue;
        const height = look.heightTiles * (HEIGHT_RANGE[0] + (HEIGHT_RANGE[1] - HEIGHT_RANGE[0]) * h)
          * (drifts ? driftHeight(drift) : stand ? standHeight(inside) : 1);
        pushMatrix(list, x + fx, 0, z + fz, yaw, look.tall ? 1.3 : 1, height);
      }
    }
    if ((x - chunk.x) % 4 === 3) yield;
  }
  const out = new Map<BladeLook, Float32Array>();
  for (const [look, list] of lists) if (list.length) out.set(look, Float32Array.from(list));
  return out;
}

/** The share of tufts kept at (fx, fz) in a tile, thinning toward each side whose neighbour has no blades. */
export function edgeKeep(fx: number, fz: number, open: { w: boolean; e: boolean; s: boolean; n: boolean }): number {
  const dist = Math.min(open.w ? 1 : fx, open.e ? 1 : 1 - fx, open.s ? 1 : fz, open.n ? 1 : 1 - fz);
  if (dist >= EDGE_TILES) return 1;
  return EDGE_KEEP + (1 - EDGE_KEEP) * (dist / EDGE_TILES);
}

/** A Babylon matrix (row-vector order): turned `yaw` about y, `spread` wide, `height` tall, standing at (x, y, z). */
export function pushMatrix(out: number[], x: number, y: number, z: number, yaw: number, spread: number, height: number): void {
  const c = Math.cos(yaw) * spread, s = Math.sin(yaw) * spread;
  out.push(c, 0, -s, 0, 0, height, 0, 0, s, 0, c, 0, x, y, z, 1);
}
