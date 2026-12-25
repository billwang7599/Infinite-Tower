/**
 * What tells a townsperson's trade, on the head. Hair comes in any cut and may be redrawn, so nothing here counts on
 * how wide it is: a scarf, a crown or a hood repaints whatever hair is there, and the rest sits on the skull (SKULLS).
 */
import type { ChibiFacing, Draw } from "../art.js";
import { ink } from "../art.js";
import {
  BASE, DEEP, LIGHT, OUTLINE, SHADOW, both, ellipse, polygon, rect, type Ink, type Mask, type Pen,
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
  const knot = rect(nape - 2, 12, nape + 1, 13);
  pen.fill(knot, ink(color, BASE));
  pen.bare(knot);
});

/** A ring round the head, `rows` thick: `topY` in the middle, a pixel or two lower at each side, as the skull rounds. */
const ringAt = (view: ChibiFacing, topY: number, drop: number, rows: number): Mask => {
  const { cx, halfWidth } = SKULLS[view];
  return (x, y) => {
    const top = topY + Math.round(drop * Math.min(1, Math.abs(x + 0.5 - cx) / halfWidth) ** 2);
    return y >= top && y < top + rows;
  };
};

/** A strip of cloth tied round the head at the brow. */
export const headband: Garment = (view, { color }) => worn((pen) => {
  const { cx, halfWidth } = SKULLS[view];
  overHair(pen, view, both(ringAt(view, 6, 1, 2), rect(Math.floor(cx - halfWidth) - 1, 0, Math.ceil(cx + halfWidth), 31)), ink(color, BASE));
  pen.shade((x) => x > cx + 3, SHADOW, color);
  pen.rim(OUTLINE);
  pen.bare(() => true);
});

/** Linen gathered round the crown, over the hair and down to the nape; its top left, then rows of tones. */
const LINEN = {
  straight: [
    "......lllbb.......",
    "....llllbbbbs.....",
    "...lllllbbbbbss...",
    "..lllllbbbbbbbss..",
    "..llllbbbbbbbbss..",
    ".lllbbbbbbbbbbsss.",
    ".lbssssssssssssbs.",
    ".lbbbbbbbbbbbbbss.",
  ],
  turned: [
    ".......lllbb.....",
    ".....llllbbbbs...",
    "....lllllbbbbbss.",
    "...lllllbbbbbbbss",
    "..lllllbbbbbbbbss",
    "..llllbbbbbbbbbss",
    "..lssssssbbbbbbss",
    "..bbbbbbbsssssbss",
    ".......bbbbbbbsbs",
    "............bbbss",
  ],
} as const;
/** A soft linen cap pulled down over the hair. */
export const cooksCap: Garment = (view, { color }) => worn((pen) => {
  const straight = view === "front" || view === "back";
  pen.grid(straight ? 7 : 8, 2, LINEN[straight ? "straight" : "turned"], {
    l: ink(color, LIGHT), b: ink(color, BASE), s: ink(color, SHADOW), d: ink(color, DEEP),
  });
});

/** Round the hair at the brow, a stone in front. */
export const circlet: Garment = (view, { color, trim }) => worn((pen) => {
  const { cx, halfWidth } = SKULLS[view];
  overHair(pen, view, ringAt(view, 6, 2, 1), ink(color, BASE));
  pen.rim(OUTLINE);
  if (trim && !fromBehind(view)) {
    const x = Math.round(view === "front" ? cx - 1 : view === "side" ? cx - halfWidth + 2 : cx - 4);
    pen.fill(rect(x, 5, x + 1, 6), ink(trim, LIGHT));
  }
  pen.bare(() => true);
});

/** A small clasp in the hair over the near temple. */
export const hairpin: Garment = (view, { color }) => worn((pen) => {
  const at: Record<ChibiFacing, readonly [number, number]> = {
    front: [21, 9], frontQuarter: [21, 9], side: [18, 9], backQuarter: [13, 9], back: [10, 9],
  };
  const [x, y] = at[view], pin = polygon([[x, y + 2], [x + 2, y], [x + 3, y + 1], [x + 1, y + 3]]);
  pen.fill(pin, ink(color, BASE));
  pen.shade(rect(x + 1, y, x + 2, y), LIGHT);
  pen.bare(pin);
});

/** Thin rims under the eyes and a bridge between them, over the face (face.ts). */
export const glasses: Garment = (view, { color }) => {
  const RIMS: Partial<Record<ChibiFacing, readonly [number, number, readonly string[]]>> = {
    front: [10, 13, ["b...bb...b", "b...bb...b", ".bbb..bbb."]],
    frontQuarter: [9, 13, ["..bbb...bb", "...bb...b.", "bb...bbb.."]],
    side: [10, 13, ["...bbbbb", "...b....", ".bb....."]],
  };
  const [x, y, rows] = RIMS[view] ?? [0, 0, []];
  return worn((pen) => {
    pen.grid(x, y, rows, { b: ink(color, BASE) });
    pen.bare(() => true);
  });
};

const CROWN = [
  "l.....ll.....b",
  "ll...lbbb...bb",
  "lbb.lbbbbb.bbs",
  "lbbbbbbbbbbbbs",
  "bbtbbbttbbbtss",
  "dddbbbbbbbbddd",
  "...dddddddd...",
];
/** Gold round the hair, three points standing over it. */
export const crown: Garment = (view, { color, trim = color }) => worn((pen) => {
  const left = Math.round(SKULLS[view].cx) - CROWN[0]!.length / 2;
  pen.grid(left, 2, CROWN, {
    l: ink(color, LIGHT), b: ink(color, BASE), s: ink(color, SHADOW), d: ink(color, DEEP), t: ink(trim, BASE),
  });
  pen.bare(() => true);
});
