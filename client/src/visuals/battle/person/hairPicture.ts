/**
 * The modelled hair's picture (art-lab/person/head.py lays it out): `HAIR_STRIPS` strips side by side, each one lock from
 * edge to edge, down it from the crown to the tips. A darker seam at both edges and a strand line or two, so big locks
 * read apart from far off, while the crown stays one smooth top; the tips in shade. The strips differ in their shine: none,
 * or a few broken, uneven flecks, so it never makes a row. The far left is the dark between the locks.
 */
import type { Picture } from "../../../gfx/look/art.js";
import type { Ramp } from "../../../gfx/look/palette.js";
import { BASE, DEEP, LIGHT, SHADOW, SHINE } from "../../../gfx/look/pixels.js";

export const HAIR_STRIPS = 4;
const STRIP_PX = 64, HEIGHT_PX = 128;
const SHINE_AT = 0.2, SEAM_FROM = 0.86, TIPS_FROM = 0.76, INSIDE = 0.03;
/** The seam's very edge is as dark as a gap, from here down. */
const EDGE_FROM = 0.27, EDGE_OUT = 0.93;
/** A fleck: its middle across, half its width, where it starts and ends going down; pointed below. */
type Fleck = readonly [at: number, half: number, from: number, to: number];
const STRIPS: readonly { flecks: readonly Fleck[]; strands: readonly number[] }[] = [
  { flecks: [], strands: [0.62] },
  { flecks: [[0.24, 0.09, 0.23, 0.33], [0.4, 0.1, 0.19, 0.37], [0.56, 0.08, 0.215, 0.29], [0.75, 0.05, 0.25, 0.33]], strands: [0.65] },
  { flecks: [[0.3, 0.06, 0.24, 0.32], [0.7, 0.09, 0.21, 0.31]], strands: [] },
  { flecks: [[0.34, 0.09, 0.22, 0.34], [0.49, 0.06, 0.245, 0.29]], strands: [0.72] },
];

/** Which of the ramp's tones is at `u` across a lock of strip `strip` and `v` down it, both 0 to 1. */
export function hairTone(u: number, v: number, strip = 0): number {
  const { flecks, strands } = STRIPS[strip]!, out = Math.abs(2 * u - 1);
  if (!strip && u < INSIDE) return DEEP;
  const deep = Math.min(...flecks.map(([at, half, from, to]) => (v > from && v < to ? Math.abs(u - at) / (half * (1 - ((v - from) / (to - from)) ** 3)) : 1)));
  if (deep < 1) return strip === 1 && deep < 0.55 && v < 0.27 ? SHINE : LIGHT;
  if (v > EDGE_FROM && out > EDGE_OUT) return DEEP;
  if (v > TIPS_FROM + 0.1 * (1 - out) || (v > SHINE_AT && out > SEAM_FROM)) return SHADOW;
  return v > 0.16 && strands.some((at) => Math.abs(u - at) < 0.012 + 0.05 * (v - 0.16)) ? SHADOW : BASE;
}

/**
 * Near-black hair is drawn darker and greyer than its ramp: the arena's sun and grade push a dark cool tone far up and
 * into navy. Pale hair, held under the noon sun, needs its lightest tone for the shine to show. Strong colours (a player's
 * red) glowed there, so what they have over `STRONG.from` is mostly taken off. The rest keep their ramps.
 */
const STRONG = { from: 0.35, kept: 0.25 } as const;
const NEAR_BLACK = { from: 0.32, to: 0.38, dark: 0.92, chroma: 0.4 } as const, PALE_FROM = 0.7;
export function drawnTones(ramp: Ramp): number[][] {
  const tones = ramp.map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
  const n = NEAR_BLACK, peak = Math.max(...tones[BASE]!) / 255, k = Math.min(1, Math.max(0, (n.to - peak) / (n.to - n.from)));
  const strength = peak - Math.min(...tones[BASE]!) / 255;
  const calm = strength > STRONG.from ? (STRONG.from + (strength - STRONG.from) * STRONG.kept) / strength : 1;
  if (peak > PALE_FROM) tones[LIGHT] = tones[SHINE]!;
  return tones.map((tone) => {
    const grey = (tone[0]! + tone[1]! + tone[2]!) / 3;
    return tone.map((c) => Math.round((grey + (c - grey) * calm * (1 - k * (1 - n.chroma))) * (1 - k * (1 - n.dark))));
  });
}

export function hairPicture(ramp: Ramp): Picture {
  const width = STRIP_PX * HAIR_STRIPS, height = HEIGHT_PX, rgba = new Uint8ClampedArray(width * height * 4);
  const tones = drawnTones(ramp);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const tone = hairTone(((x % STRIP_PX) + 0.5) / STRIP_PX, (y + 0.5) / height, Math.floor(x / STRIP_PX));
      rgba.set([...tones[tone]!, 255], (y * width + x) * 4);
    }
  }
  return { width, height, rgba };
}
