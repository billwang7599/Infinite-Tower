/**
 * The modelled hair's picture (art-lab/person/head.py lays it out): across it one lock, down it from the crown to the
 * tips. A soft band of shine, thin toward the lock's edges; below it a darker seam at each edge, so big locks read apart
 * from far off, while the crown stays one smooth top; the tips in shade. The far left is the dark between the locks.
 */
import type { Picture } from "../../../gfx/look/art.js";
import type { Ramp } from "../../../gfx/look/palette.js";
import { BASE, DEEP, LIGHT, SHADOW } from "../../../gfx/look/pixels.js";

export const HAIR_PX = 64;
const SHINE = { at: 0.25, bend: 0.05, half: 0.055 }, SEAM_FROM = 0.84, TIPS_FROM = 0.76, INSIDE_FROM = 0.985;

/** Which of the ramp's tones is at `u` across a lock and `v` down it, both 0 to 1. */
export function hairTone(u: number, v: number): number {
  const out = Math.abs(2 * u - 1);
  if (u < 0.5 && out > INSIDE_FROM) return DEEP;
  if (Math.abs(v - SHINE.at - SHINE.bend * out) < SHINE.half * (1 - out * out)) return LIGHT;
  return (out > SEAM_FROM && v > SHINE.at) || v > TIPS_FROM ? SHADOW : BASE;
}

export function hairPicture(ramp: Ramp): Picture {
  const n = HAIR_PX, rgba = new Uint8ClampedArray(n * n * 4);
  const tones = ramp.map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) rgba.set([...tones[hairTone((x + 0.5) / n, (y + 0.5) / n)]!, 255], (y * n + x) * 4);
  }
  return { width: n, height: n, rgba };
}
