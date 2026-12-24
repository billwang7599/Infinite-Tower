import { landNoise } from "./landNoise.js";

/**
 * A lawn covers its ground, but not evenly: thicker and taller in some swells, thinner and lower in others, and thinning
 * out over most of a tile toward a path, water or the pad, as worn ground does.
 */
export const DRIFT = {
  /** Drift size: noise cycles a tile (about one swell every four tiles). */
  scale: 0.26,
  /** The share of a lawn's patches kept, and how tall they grow, in the thinnest and the thickest drifts. */
  share: [0.55, 1] as const, height: [0.62, 1] as const,
  /** Within this many tiles of bare ground a lawn thins out; at its very edge this share is kept. */
  bareTiles: 0.85, bareKeep: 0.12,
};

/** How deep in a drift (x, z) lies: 0 between them, 1 at the thickest. */
export function driftAt(x: number, z: number): number {
  const n = 0.75 * landNoise(x * DRIFT.scale + 3.7, z * DRIFT.scale + 9.1) + 0.25 * landNoise(x * 0.9 + 1.3, z * 0.9 + 4.4);
  // Value noise bunches round 0.5: stretched so the drifts reach both ends.
  const t = Math.min(1, Math.max(0, (n - 0.5) * 2.4 + 0.5));
  return t * t * (3 - 2 * t);
}

const between = ([a, b]: readonly [number, number], t: number) => a + (b - a) * t;
export const driftShare = (x: number, z: number): number => between(DRIFT.share, driftAt(x, z));
export const driftHeight = (x: number, z: number): number => between(DRIFT.height, driftAt(x, z));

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
export const STAND = { edgeTiles: 0.7, edgeKeep: 0.5, edgeHeight: 0.6 };

const ease = (t: number) => t * t * (3 - 2 * t);

/** The share of a stand's tufts kept `dist` tiles in from its edge. */
export const standKeep = (dist: number): number =>
  STAND.edgeKeep + (1 - STAND.edgeKeep) * ease(Math.min(1, Math.max(0, dist) / STAND.edgeTiles));

/** A stand's tuft height share `dist` tiles in from its edge. */
export const standHeight = (dist: number): number =>
  STAND.edgeHeight + (1 - STAND.edgeHeight) * ease(Math.min(1, Math.max(0, dist) / STAND.edgeTiles));
