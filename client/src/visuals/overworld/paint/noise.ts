/**
 * Soft noise for painting in code: a hash, smooth value noise and its layered sum. `period` (in noise cells) makes it
 * repeat, so a texture painted with it tiles without a seam.
 */
export function hash2(x: number, y: number, seed = 0): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const wrap = (i: number, period: number) => (period > 0 ? ((i % period) + period) % period : i);
const ease = (t: number) => t * t * (3 - 2 * t);

/** Value noise in 0..1, smooth between whole-number points. */
export function valueNoise(x: number, y: number, seed = 0, period = 0): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = ease(x - ix), fy = ease(y - iy);
  const x0 = wrap(ix, period), x1 = wrap(ix + 1, period), y0 = wrap(iy, period), y1 = wrap(iy + 1, period);
  const a = hash2(x0, y0, seed), b = hash2(x1, y0, seed), c = hash2(x0, y1, seed), d = hash2(x1, y1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** `octaves` of value noise, each twice as fine and half as strong, in 0..1. */
export function fbm(x: number, y: number, octaves = 3, seed = 0, period = 0): number {
  let sum = 0, weight = 0, amp = 1, f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += valueNoise(x * f, y * f, seed + o * 17, period * f) * amp;
    weight += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / weight;
}

export const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A flat distance: Math.hypot guards against overflow at several times the cost, and painting asks at every point. */
export const dist2 = (x: number, y: number): number => Math.sqrt(x * x + y * y);

export const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
