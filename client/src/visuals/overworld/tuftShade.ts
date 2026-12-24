import type { Rect } from "@infinite-tower/shared";
import { MATRIX_FLOATS } from "./blades.js";

/**
 * Grass tufts sit in the ground: each one's foot is painted into the ground's picture as a soft cool shade, free while
 * playing. The picture's alpha (nothing else reads it) keeps how tall the grass stands there, so the ground's shader
 * can lay the tufts' shadows away from the sun as it turns (groundMaterial.ts).
 */
export const TUFT_SHADE = {
  /** The shade's reach round a tuft's foot, tiles, for a tuft a tile tall and as its height goes to nothing. */
  reachPerTile: 0.2, leastReach: 0.13,
  /** The most light taken off at the foot, per channel: the sky's blue least. */
  dark: [0.26, 0.21, 0.12] as const,
};
/** The tallest grass the alpha holds, tiles, and the alpha it takes: never near 0, which would cost the colour bits. */
export const TUFT_HEIGHT = { tiles: 0.8, alpha: 110 };

/** Shades `px` (a chunk's picture, row 0 its north edge) under `tufts` (blades.ts's matrices), a batch at a time. */
export function* shadeTufts(
  px: Uint8ClampedArray, pxPerTile: number, chunk: Rect, tufts: Iterable<Float32Array>,
): Generator<void, void> {
  const W = chunk.w * pxPerTile, H = chunk.h * pxPerTile, shade = new Float32Array(W * H);
  let n = 0;
  for (const m of tufts) {
    for (let i = 0; i < m.length; i += MATRIX_FLOATS) {
      const height = m[i + 5]!, cx = (m[i + 12]! - chunk.x) * pxPerTile, cy = (chunk.z + chunk.h - m[i + 14]!) * pxPerTile;
      const r = (TUFT_SHADE.leastReach + TUFT_SHADE.reachPerTile * height) * pxPerTile;
      const x1 = Math.min(W - 1, Math.floor(cx + r)), y1 = Math.min(H - 1, Math.floor(cy + r));
      for (let y = Math.max(0, Math.ceil(cy - r)); y <= y1; y++) {
        for (let x = Math.max(0, Math.ceil(cx - r)); x <= x1; x++) {
          const d2 = ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2) / (r * r);
          if (d2 >= 1) continue;
          const k = (1 - d2) ** 2, at = y * W + x, o = at * 4;
          if (k > shade[at]!) shade[at] = k;
          const alpha = 255 - Math.min(1, height / TUFT_HEIGHT.tiles) * Math.sqrt(k) * TUFT_HEIGHT.alpha;
          if (alpha < px[o + 3]!) px[o + 3] = alpha;
        }
      }
      if (++n % 250 === 0) yield;
    }
  }
  yield;
  for (let at = 0; at < shade.length; at++) {
    const k = shade[at]!;
    if (k === 0) continue;
    for (let c = 0; c < 3; c++) px[at * 4 + c]! *= 1 - k * TUFT_SHADE.dark[c]!;
  }
}
