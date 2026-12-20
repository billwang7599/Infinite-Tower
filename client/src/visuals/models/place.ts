/** Where a prop stands: at (x, z) on the ground (or at height `y`), turned `yaw` and scaled evenly. */
export interface PropSpot { x: number; y?: number; z: number; scale: number; yaw: number }

/** A round piece of ground kept clear (another prop's place, a path). */
export interface KeepOut { x: number; z: number; radius: number }

export interface ClearSpotsOptions {
  count: number;
  /** The ring props stand in, from the arena's centre: `near` keeps them out of the fighting space. */
  near: number;
  far: number;
  /** The least distance between two props' feet. */
  spacing: number;
  minScale: number;
  maxScale: number;
  keepOut: readonly KeepOut[];
}

const TRIES_EACH = 30;

/**
 * Up to `count` spots in a ring, none nearer than `spacing` to another or inside a kept-out spot. A crowded ring gets
 * fewer, never an endless search. The same `rand` places the same props.
 */
export function clearSpots(rand: () => number, opts: ClearSpotsOptions): PropSpot[] {
  const spots: PropSpot[] = [];
  for (let tries = 0; spots.length < opts.count && tries < opts.count * TRIES_EACH; tries++) {
    const a = rand() * Math.PI * 2;
    // Even over the ring's area, not bunched at its inside.
    const r = Math.sqrt(opts.near ** 2 + rand() * (opts.far ** 2 - opts.near ** 2));
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    const scale = opts.minScale + rand() * (opts.maxScale - opts.minScale), yaw = rand() * Math.PI * 2;
    if (opts.keepOut.some((k) => Math.hypot(x - k.x, z - k.z) < k.radius)) continue;
    if (spots.some((s) => Math.hypot(x - s.x, z - s.z) < opts.spacing)) continue;
    spots.push({ x, z, scale, yaw });
  }
  return spots;
}

/** One of `weights`' keys, each as likely as its weight. */
export function pickVariant<K extends string>(rand: () => number, weights: Readonly<Record<K, number>>): K {
  const keys = Object.keys(weights) as K[];
  let roll = rand() * keys.reduce((sum, k) => sum + weights[k], 0);
  for (const k of keys) {
    roll -= weights[k];
    if (roll < 0) return k;
  }
  return keys[keys.length - 1]!;
}
