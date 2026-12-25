/**
 * What tells a townsperson's trade, on the body: a few big shapes, drawn each way the chibi faces against the
 * body's frame, so each fits every body type. The body is six rows from neck to hands and four more to the soles:
 * a garment is a patch of colour with a clear edge, never folds or fittings.
 */
import { ink, type ChibiFacing, type Draw, type Frame, type Layer, type Piece } from "../art.js";
import { above, below, chibiSleeves, columns } from "../outfit.js";
import {
  BASE, DEEP, LIGHT, SHADOW, both, farSide, grow, minus, polygon, rect, union, type Mask, type Pen,
} from "../pixels.js";

/** Materials: the look's own "cloth" and "accent", or any of palette.ts's and colors.ts's. */
export interface Colors { color: string; trim?: string }
export type Garment = (view: ChibiFacing, colors: Colors) => Piece;

export const WIDTH = 32;
const SOLES_Y = 30;
export const fromBehind = (view: ChibiFacing) => view === "back" || view === "backQuarter";
export const row = (y: number): Mask => rect(0, y, WIDTH - 1, y);
export const cols = (from: number, to: number): Mask => rect(from, 0, to, WIDTH - 1);

/** The columns of the front of the body that show, out of the torso's `l` to `r`: views are turned to the left. */
function frontOf(view: ChibiFacing, l: number, r: number): Mask {
  switch (view) {
    case "front": return cols(l, r);
    case "frontQuarter": return cols(0, r - 2);
    case "side": return cols(0, l + 3);
    case "backQuarter": return cols(0, l);
    case "back": return () => false;
  }
}

/** Hangs from row `top` to row `bottom`, as wide as the torso at the waist and `flare` wider each side at the hem. */
function skirt({ torso, waistY }: Frame, top: number, bottom: number, flare: number): Mask {
  const [l, r] = columns(torso, waistY, WIDTH);
  return polygon([[l, top], [r + 1, top], [r + 1 + flare, bottom + 1], [l - flare, bottom + 1]]);
}

export function lit(pen: Pen, mask: Mask, color: string, depth = 2): void {
  pen.fill(mask, ink(color, BASE));
  pen.shade(farSide(mask, depth), SHADOW, color);
}

/** The column a front opening, a stole or a clasp is at: none from behind. */
function opening(view: ChibiFacing, frame: Frame): Mask {
  const [l] = columns(frame.torso, frame.waistY, WIDTH);
  if (fromBehind(view)) return () => false;
  return view === "side" ? cols(0, l) : cols(frame.middle - 1, frame.middle);
}

/** A bib and a skirt to the knee, tied at the back. */
export const apron: Garment = (view, { color }) => ({
  torsowear: (pen, frame) => {
    const { torso, collarY, waistY } = frame, [l, r] = columns(torso, waistY, WIDTH);
    const front = frontOf(view, l, r), low = skirt(frame, waistY, waistY + 4, 1);
    if (fromBehind(view)) {
      const sides = view === "back" ? union(cols(0, l), cols(r, WIDTH)) : cols(0, l + 1);
      lit(pen, both(low, sides), color, 1);
      pen.fill(both(torso, row(waistY)), ink(color, SHADOW));
      const knot = view === "back" ? 15 : frame.middle - 1;
      pen.fill(rect(knot, waistY, knot + 1, waistY + 2), ink(color, BASE));
      for (const y of [collarY + 1, collarY + 2]) for (const x of [knot - 1, knot + 2]) pen.dot(x, y, ink(color, SHADOW));
      return;
    }
    const bib = both(both(torso, front), rect(0, collarY + 1, WIDTH, waistY));
    lit(pen, union(minus(bib, view === "front" ? union(cols(0, l), cols(r, WIDTH)) : () => false), both(low, grow(front))), color);
    pen.fill(both(both(torso, front), row(waistY)), ink(color, SHADOW));
  },
});

/** Only the skirt of an apron, tied at the waist. */
export const waistApron: Garment = (view, colors) => {
  const whole = apron(view, colors).torsowear!;
  return { torsowear: fromBehind(view) ? whole : (pen, frame) => {
    const { torso, waistY } = frame, [l, r] = columns(torso, waistY, WIDTH);
    lit(pen, both(skirt(frame, waistY, waistY + 4, 1), grow(frontOf(view, l, r))), colors.color);
    pen.fill(both(torso, row(waistY)), ink(colors.color, LIGHT));
  } };
};

/** To the ankles, sleeves and all, a line of trim down the front and round the hem. */
export const robe: Garment = (view, { color, trim }) => ({
  torsowear: (pen, frame) => {
    const { torso, collarY, waistY } = frame;
    const cloth = union(both(torso, below(collarY)), skirt(frame, waistY, SOLES_Y - 1, 1.6));
    lit(pen, cloth, color, 3);
    pen.shade(both(torso, row(waistY)), DEEP);
    if (!trim) return;
    pen.fill(both(cloth, row(SOLES_Y - 2)), ink(trim, BASE));
    pen.fill(both(both(cloth, opening(view, frame)), above(SOLES_Y - 2)), ink(trim, BASE));
  },
  armwear: (pen, frame) => {
    const sleeves = chibiSleeves(frame);
    lit(pen, sleeves, color, 1);
    if (trim) pen.fill(both(sleeves, row(frame.waistY - 1)), ink(trim, SHADOW));
  },
});

/** Over the chest and back, the sleeves left bare: a breastplate, a jerkin, a sheepskin. */
export const vest: Garment = (view, { color }) => ({
  torsowear: (pen, { torso, collarY, waistY, middle }) => {
    const body = both(torso, rect(0, collarY, WIDTH, waistY));
    lit(pen, both(body, above(waistY - 1)), color);
    pen.shade(both(body, both(row(collarY + 1), cols(0, middle - 1))), LIGHT, color);
    pen.fill(both(torso, row(waistY + 1)), ink(color, DEEP));
    if (view === "front") pen.shade(both(cols(middle, middle), body), SHADOW, color);
  },
});

/** A strip of cloth down the front and the back, belted. */
export const tabard: Garment = (view, { color, trim = color }) => ({
  torsowear: (pen, frame) => {
    const { torso, collarY, waistY } = frame, [l, r] = columns(torso, waistY, WIDTH);
    const strip = both(union(both(torso, below(collarY + 1)), skirt(frame, waistY, waistY + 4, 0)),
      view === "side" ? minus(cols(0, WIDTH), cols(l + 3, l + 4)) : cols(l, r));
    lit(pen, strip, color);
    pen.fill(both(torso, row(waistY)), ink("leather", BASE));
    pen.fill(both(strip, row(waistY + 3)), ink(trim, BASE));
  },
});

/** The tunic let down to the knees, belted. */
export const coat: Garment = (_view, { color, trim }) => ({
  torsowear: (pen, frame) => {
    const { waistY, middle } = frame, cloth = skirt(frame, waistY + 1, waistY + 4, 1.2);
    lit(pen, cloth, color, 3);
    pen.shade(cols(middle, middle), DEEP, color);
    if (trim) pen.fill(both(cloth, row(waistY + 4)), ink(trim, BASE));
  },
});

/** A shirt's sleeves under a vest or an apron, in a colour of their own. */
export const sleeves: Garment = (_view, { color }) => ({ armwear: (pen, frame) => lit(pen, chibiSleeves(frame), color, 1) });

/** Draws both, layer by layer. */
export function together(pieces: readonly Piece[]): Piece {
  const out: Partial<Record<Layer, Draw>> = {};
  for (const piece of pieces) for (const [layer, draw] of Object.entries(piece) as [Layer, Draw][]) {
    const was = out[layer];
    out[layer] = was ? (pen, frame) => { was(pen, frame); draw(pen, frame); } : draw;
  }
  return out;
}
