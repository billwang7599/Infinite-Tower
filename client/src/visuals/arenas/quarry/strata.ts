import { smoothstep } from "../paint.js";
import { TERRACE } from "./layout.js";

/**
 * The cut steps' beds of rock, from the floor up, as × the baked sandstone: rust-brown low down, so the pale giant
 * stands clear of the wall behind it, then sand, chalk, a cool slate seam, ochre and pale stone at the rim.
 */
export const BEDS: readonly (readonly [number, number, number])[] = [
  [0.78, 0.63, 0.58], [0.9, 0.74, 0.65], [1.04, 0.99, 0.92], [0.7, 0.73, 0.82], [0.96, 0.8, 0.62], [1.03, 0.97, 0.9],
];

/** The bed at a height of the model (m): one a step, its top face the bed's own, dustier. */
export function bedAt(y: number): readonly [number, number, number] {
  const step = Math.min(BEDS.length - 1, Math.max(0, Math.ceil(y / TERRACE.riseM - 0.02) - 1));
  return BEDS[step]!;
}

/** Tints the steps' vertex colours (sRGB, 4 a vertex) by the bed each vertex lies in. */
export function layStrata(positions: ArrayLike<number>, colors: Float32Array | number[], normals: ArrayLike<number> | null): void {
  for (let i = 0; i < positions.length / 3; i++) {
    const bed = bedAt(positions[3 * i + 1]!), flat = normals ? smoothstep(0.6, 0.95, normals[3 * i + 1]!) : 0;
    for (let k = 0; k < 3; k++) {
      // Dust settles on what lies flat, so the ledges stay sandstone and draw each bed's edge.
      const tint = bed[k]! + (1 - bed[k]!) * 0.6 * flat;
      colors[4 * i + k] = Math.min(1, colors[4 * i + k]! * tint);
    }
  }
}
