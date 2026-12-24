import { landNoise } from "./landNoise.js";

/**
 * The smooth look's short grass grows in drifts, not as an even sprinkle: thick and a little taller in some swells,
 * thin to bare in others, and thinning out over a tile or so toward a path, water or rock, as worn ground does. The
 * drifts average one, so a lawn costs what it did.
 */
export const DRIFT = {
  /** Drift size: noise cycles a tile (about one swell every four tiles). */
  scale: 0.26,
  /** Thinnest and thickest share of a lawn's tufts. */
  least: 0.15, most: 2,
  /** Within this many tiles of bare ground, tufts thin out; at its very edge this share is kept. */
  bareTiles: 1.3, bareKeep: 0.05,
  /** Height: the thinnest drifts' tufts are this share of the thickest's. */
  shortest: 0.7,
};

/** The share of a lawn's tufts growing at (x, z): about 1 on average, DRIFT.least to DRIFT.most. */
export function driftAt(x: number, z: number): number {
  const n = 0.75 * landNoise(x * DRIFT.scale + 3.7, z * DRIFT.scale + 9.1) + 0.25 * landNoise(x * 0.9 + 1.3, z * 0.9 + 4.4);
  // Value noise bunches round 0.5: stretched so the drifts reach both ends.
  const t = Math.min(1, Math.max(0, (n - 0.5) * 2.4 + 0.5));
  return DRIFT.least + (DRIFT.most - DRIFT.least) * t * t * (3 - 2 * t);
}

/** A tuft's height share in a drift that thick: thicker grass grows taller. */
export const driftHeight = (drift: number): number =>
  DRIFT.shortest + (1 - DRIFT.shortest) * Math.min(1, (drift - DRIFT.least) / (1 - DRIFT.least));

/** The share kept `dist` tiles from the nearest bare ground (a path, water, rock). */
export function bareKeep(dist: number): number {
  if (dist >= DRIFT.bareTiles) return 1;
  const t = Math.max(0, dist) / DRIFT.bareTiles;
  return DRIFT.bareKeep + (1 - DRIFT.bareKeep) * t * t * (3 - 2 * t);
}

/** Distance from (x, z) to the nearest of `bare` tiles (their x, z corners), tiles; Infinity if none. */
export function distToBare(x: number, z: number, bare: readonly number[]): number {
  let best = Infinity;
  for (let i = 0; i < bare.length; i += 2) {
    const bx = bare[i]!, bz = bare[i + 1]!;
    const dx = Math.max(bx - x, 0, x - bx - 1), dz = Math.max(bz - z, 0, z - bz - 1);
    const d = dx * dx + dz * dz;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/**
 * A stand of tall grass (smooth look) has a soft, ragged edge: within STAND.edgeTiles of grass that isn't tall, its
 * tufts thin and stand shorter, so it grows out of the meadow instead of ending in a wall. Only inside its own tiles:
 * where tall grass is (and hides you) stays exactly where it was.
 */
export const STAND = { edgeTiles: 0.9, edgeKeep: 0.45, edgeHeight: 0.5 };

const ease = (t: number) => t * t * (3 - 2 * t);

/** The share of a stand's tufts kept `dist` tiles in from its edge. */
export const standKeep = (dist: number): number =>
  STAND.edgeKeep + (1 - STAND.edgeKeep) * ease(Math.min(1, Math.max(0, dist) / STAND.edgeTiles));

/** A stand's tuft height share `dist` tiles in from its edge. */
export const standHeight = (dist: number): number =>
  STAND.edgeHeight + (1 - STAND.edgeHeight) * ease(Math.min(1, Math.max(0, dist) / STAND.edgeTiles));
