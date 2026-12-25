/**
 * What tells a townsperson's trade, on the head. Hair comes in any cut and may be redrawn, so nothing here counts on
 * how wide it is: a scarf, a crown or a hood repaints whatever hair is there, and the rest sits on the skull (SKULLS).
 */
import type { ChibiFacing, Draw } from "../art.js";
import { ink } from "../art.js";
import {
  BASE, DEEP, LIGHT, SHADOW, both, ellipse, minus, rect, union, type Ink, type Mask, type Pen,
} from "../pixels.js";
import { fromBehind, type Garment } from "./garments.js";

/** The bare skull each way the chibi faces (head.ts): its middle, half its width and its top row. */
export const SKULLS: Readonly<Record<ChibiFacing, { cx: number; halfWidth: number; topY: number }>> = {
  front: { cx: 16, halfWidth: 8, topY: 3 },
  frontQuarter: { cx: 16.5, halfWidth: 8, topY: 3 },
  side: { cx: 17, halfWidth: 8, topY: 3 },
  backQuarter: { cx: 16.5, halfWidth: 8, topY: 3 },
  back: { cx: 16, halfWidth: 8, topY: 3 },
};

const worn = (draw: Draw): { headwear: Draw } => ({ headwear: draw });
/** Repaint the hair on the skull inside `mask`, a ponytail's tie included; the tail itself hangs clear of it. */
const overHair = (pen: Pen, view: ChibiFacing, mask: Mask, paint: Ink): void => {
  const { cx, halfWidth } = SKULLS[view], head = both(mask, ellipse(cx, 11.4, halfWidth + 1.6, 10));
  for (const material of ["hair", "accent"]) pen.cover(head, material, paint);
};
/** A line round the head, `frontY` at the brow and `backY` at the nape: everything above it. */
const aboveLine = (view: ChibiFacing, frontY: number, backY: number): Mask => {
  const { cx, halfWidth } = SKULLS[view], left = cx - halfWidth;
  switch (view) {
    case "front": return (_x, y) => y <= frontY;
    case "back": return (_x, y) => y <= backY;
    default: {
      const far = view === "backQuarter" ? 0.4 : 1;
      return (x, y) => y <= frontY + (backY - frontY) * Math.min(1, Math.max(0, (x - left) / (2 * halfWidth * far)));
    }
  }
};

/** Tied over the hair, coming to a point at the nape, where it's knotted. */
export const headscarf: Garment = (view, { color }) => worn((pen) => {
  const { cx } = SKULLS[view], nape = view === "back" ? cx : cx + 2;
  const cloth: Mask = fromBehind(view) ? (x, y) => y <= 12 - Math.abs(x + 0.5 - nape) * 0.6 : aboveLine(view, 6, 10);
  overHair(pen, view, cloth, ink(color, BASE));
  pen.shade((x) => x > cx + 3, SHADOW, color);
  pen.shade((x, y) => y <= 4 && x < cx + 1, LIGHT, color);
  if (!fromBehind(view)) return;
  const knot = union(rect(nape - 1, 12, nape, 13), rect(nape - 2, 14, nape - 2, 15), rect(nape + 1, 14, nape + 1, 15));
  pen.fill(knot, ink(color, BASE));
  pen.shade(rect(nape - 1, 12, nape, 12), DEEP);
  pen.bare(knot);
});

/** Close to the skull, to the brow: a quarryman's leather cap, its rim in the trim. */
export const skullcap: Garment = (view, { color, trim = color }) => worn((pen) => {
  const { cx } = SKULLS[view], cap = aboveLine(view, 6, 7);
  overHair(pen, view, cap, ink(color, BASE));
  pen.shade((x) => x > cx + 3, SHADOW, color);
  pen.shade((x, y) => y <= 4 && x < cx + 1, LIGHT, color);
  overHair(pen, view, minus(aboveLine(view, 7, 8), cap), ink(trim, BASE));
});

/** A white puff on a band. */
export const cooksCap: Garment = (view, { color }) => worn((pen) => {
  const { cx } = SKULLS[view];
  const puff = ellipse(cx, 3.2, 7, 3.2), band = rect(Math.round(cx) - 5, 5, Math.round(cx) + 4, 6);
  pen.fill(union(puff, band), ink(color, BASE));
  pen.shade((x) => x > cx + 3, SHADOW);
  pen.shade(rect(0, 5, 31, 5), SHADOW);
});

/** A scholar's: a wide soft disc on a band. */
export const flatCap: Garment = (view, { color, trim = color }) => worn((pen) => {
  const { cx } = SKULLS[view], disc = ellipse(cx, 4, 8.9, 3), band = rect(0, 6, 31, 7);
  overHair(pen, view, band, ink(trim, BASE));
  pen.shade((x) => x > cx + 3, SHADOW, trim);
  pen.bare(band);
  pen.fill(disc, ink(color, BASE));
  pen.shade((x, y) => disc(x, y) && x > cx + 3, SHADOW, color);
  pen.shade((x, y) => disc(x, y) && y <= 3 && x < cx + 2, LIGHT, color);
});

/** Round the hair at the brow, a stone in front. */
export const circlet: Garment = (view, { color, trim }) => worn((pen) => {
  const { cx, halfWidth } = SKULLS[view], ring = rect(0, 6, 31, 6);
  overHair(pen, view, ring, ink(color, BASE));
  pen.cover(ring, "skin", ink(color, BASE));
  if (trim && !fromBehind(view)) {
    const x = view === "front" ? cx - 1 : view === "side" ? cx - halfWidth : cx - 4;
    pen.fill(rect(Math.round(x), 6, Math.round(x) + 1, 7), ink(trim, LIGHT));
  }
  pen.bare(() => true);
});

const CROWN = [
  ".l....ll....b.",
  "ll...lbbb...bb",
  "lbb.lbbbbb.bbs",
  "lbbbbbbbbbbbbs",
  "bbtbbbttbbbtss",
  "dddddddddddddd",
];
/** Gold round the hair, three points standing over it. */
export const crown: Garment = (view, { color, trim = color }) => worn((pen) => {
  const left = Math.round(SKULLS[view].cx) - CROWN[0]!.length / 2;
  pen.grid(left, 1, CROWN, {
    l: ink(color, LIGHT), b: ink(color, BASE), s: ink(color, SHADOW), d: ink(color, DEEP), t: ink(trim, BASE),
  });
  pen.bare(() => true);
});
