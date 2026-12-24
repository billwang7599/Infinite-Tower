import type { Rect, Vec3 } from "@infinite-tower/shared";

/**
 * How many plants are drawn how far off. Every plant has a distance it's gone by; near the eye all stand, and further off
 * more and more have gone (each sinking into the ground on its way out: plantMaterial.ts), the rest wider. A mesh keeps
 * its plants furthest-seen first, so for a chunk that far off only the first so many are drawn.
 */
export interface Reach {
  /** All of them stand nearer than this, tiles; none past `to`. */
  from: number;
  to: number;
  /** How the rest go between: 1 evenly over the distance, more: most of them soon. */
  curve: number;
}

/** The distance the plant at `rank` (0 the last to go, 1 the first) is gone by. */
export const goneBy = (rank: number, { from, to, curve }: Reach): number => to - (to - from) * rank ** (1 / curve);

/** How many of `gone` (furthest first) are still seen from `dist` tiles off. */
export function countSeen(gone: Float32Array, dist: number): number {
  let lo = 0, hi = gone.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (gone[mid]! > dist) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** The least distance from the eye to anywhere on the ground in `rect`. */
export function eyeToRect(eye: Vec3, { x, z, w, h }: Rect): number {
  const dx = Math.max(x - eye.x, 0, eye.x - x - w), dz = Math.max(z - eye.z, 0, eye.z - z - h);
  return Math.hypot(dx, dz, eye.y);
}
