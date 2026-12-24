import { fbm } from "./noise.js";

/**
 * Fast soft noise for painting big textures: one tiling table of layered value noise, made once, read with bilinear
 * filtering. `noiseAt(x, y)` is smooth at a scale of about 1 unit and repeats every PERIOD units; a painter scales
 * and offsets its coordinates to take patches of any size, and adds two reads at odd scales where a repeat might show.
 */
const CELL_TEXELS = 16;
export const PERIOD = 16;
const SIZE = CELL_TEXELS * PERIOD;
const MASK = SIZE - 1;

let table: Float32Array | null = null;

function made(): Float32Array {
  if (table) return table;
  table = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) table[y * SIZE + x] = fbm(x / CELL_TEXELS, y / CELL_TEXELS, 4, 3, PERIOD);
  }
  // Stretched to fill 0..1: layered noise bunches round the middle.
  let lo = 1, hi = 0;
  for (const v of table) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  for (let i = 0; i < table.length; i++) table[i] = (table[i]! - lo) / (hi - lo);
  return table;
}

/** Soft noise in 0..1 at (x, y), in noise units. SIZE is a power of two, so wrapping is a mask (hot: painting). */
export function noiseAt(x: number, y: number): number {
  const t = table ?? made();
  const fx = x * CELL_TEXELS, fy = y * CELL_TEXELS;
  const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
  const x0 = ix & MASK, y0 = (iy & MASK) * SIZE, x1 = (x0 + 1) & MASK, y1 = ((iy + 1) & MASK) * SIZE;
  const a = t[y0 + x0]!, b = t[y0 + x1]!, c = t[y1 + x0]!, d = t[y1 + x1]!;
  return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
}

/** Noise centred on 0 (-0.5..0.5), from two reads at unrelated scales so no repeat lines up. */
export function patchAt(x: number, y: number): number {
  return (noiseAt(x, y) * 0.65 + noiseAt(x * 0.37 + 5.3, y * 0.37 + 11.7) * 0.35) - 0.5;
}
