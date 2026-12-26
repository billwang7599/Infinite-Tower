/**
 * Soft banks: the ground by water sinks by how wet the tiles round it are, blurred, so a bank is a slope whose
 * waterline runs a little outside the tiles' edge and rounds off at every corner, with no step. Every water tile lies
 * wholly under the surface, its own corners too, so the bed's paint never shows above the water.
 */

/** Half the blur's width, in tiles. */
const BLUR_TILES = 0.35;
/**
 * The bank wanders: the land reads the tiles' wetness from a spot nudged by slow noise, up to this far, and blurred
 * wider, so a straight run of tiles makes a gently curving bank and its corners no regular scallops. Looks only:
 * which tiles are water (and so what you can walk) stays the map's.
 */
export const BANK = { wanderTiles: 0.32, blurTiles: 0.55, waveTiles: 2.2 };
/** A point on a water tile is never less wet than a tile's corner by three dry ones, so the bed never shows above. */
const WATER_TILE_LEAST = 0.25;
/** The wetness over which the ground goes from dry land to the full bed: a water tile's corner (a quarter wet) is
 * already half sunk, deep enough to be under the surface. */
const SINK_FROM = 0;
const SINK_TO = 0.5;

/** The share of the square round (x, z) that lies on water tiles; `wet` takes a tile's south-west corner. */
export function wetness(wet: (tileX: number, tileZ: number) => boolean, x: number, z: number, r = BLUR_TILES): number {
  const x0 = x - r, x1 = x + r, z0 = z - r, z1 = z + r;
  let sum = 0;
  for (let i = Math.floor(x0); i < x1; i++) {
    const across = Math.min(x1, i + 1) - Math.max(x0, i);
    if (across <= 0) continue;
    for (let j = Math.floor(z0); j < z1; j++) {
      const along = Math.min(z1, j + 1) - Math.max(z0, j);
      if (along > 0 && wet(i, j)) sum += across * along;
    }
  }
  return Math.min(1, sum / (4 * r * r));
}

/** 0 on dry land to 1 at the bed's full depth, eased at both ends. */
export function sink(w: number): number {
  const t = Math.min(1, Math.max(0, (w - SINK_FROM) / (SINK_TO - SINK_FROM)));
  return t * t * (3 - 2 * t);
}

const fract = (x: number) => x - Math.floor(x);
const hash = (x: number, z: number) => fract(Math.sin(x * 127.1 + z * 311.7) * 43758.5453);
function smoothNoise(x: number, z: number): number {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return (a + (b - a) * ux) * (1 - uz) + (c + (d - c) * ux) * uz;
}

/** Whether (x, z) lies on a water tile, any of its edges and corners included. */
function touchesWet(wet: (tileX: number, tileZ: number) => boolean, x: number, z: number): boolean {
  const near = 1e-6;
  return wet(Math.floor(x - near), Math.floor(z - near)) || wet(Math.floor(x + near), Math.floor(z - near))
    || wet(Math.floor(x - near), Math.floor(z + near)) || wet(Math.floor(x + near), Math.floor(z + near));
}

/** The bank's wetness at (x, z): the tiles' wetness read from a wandering spot, blurred wider (BANK). */
export function bankWetness(wet: (tileX: number, tileZ: number) => boolean, x: number, z: number): number {
  const k = 1 / BANK.waveTiles;
  const wx = x + (smoothNoise(x * k + 3.1, z * k) - 0.5) * 2 * BANK.wanderTiles;
  const wz = z + (smoothNoise(x * k, z * k + 8.3) - 0.5) * 2 * BANK.wanderTiles;
  const own = touchesWet(wet, x, z) ? WATER_TILE_LEAST : 0;
  return Math.max(own, wetness(wet, wx, wz, BANK.blurTiles));
}
