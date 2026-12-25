/** Costume pieces worn over the shoulders and round the neck: cloaks, shawls, furs, plates, straps (see garments.ts). */
import { ink, type Draw, type Frame } from "../art.js";
import { WIDTH, cols, fromBehind, lit, row, type Garment } from "./garments.js";
import { columns } from "../outfit.js";
import {
  BASE, DEEP, LIGHT, SHADOW, both, farSide, grow, minus, polygon, rect, underside, union, type Mask,
} from "../pixels.js";

/** The shoulders and upper arms, down to row `bottom`. */
function shoulders({ torso, arms, collarY }: Frame, bottom: number): Mask {
  return both(grow(both(union(torso, arms), rect(0, collarY, WIDTH, bottom))), rect(0, collarY, WIDTH, bottom));
}

/** Down the back to row `hemY`, wider at the hem; hands stay out of it. With a `yoke` it closes over the shoulders too. */
const cloakTo = (hemY: number, yoke: boolean): Garment => (view, { color, trim }) => {
  const over: Draw = (pen, frame) => {
    if (!yoke) return;
    const cloth = shoulders(frame, frame.collarY + 2);
    lit(pen, cloth, color, 3);
    if (trim) pen.fill(both(cloth, underside(cloth, 1)), ink(trim, BASE));
  };
  const back = (frame: Frame): Mask => {
    const [l, r] = columns(union(frame.torso, frame.arms), frame.collarY + 2, WIDTH), top = frame.collarY;
    switch (view) {
      case "front": return polygon([[l + 1, top], [r, top], [r + 2, hemY + 1], [l - 1, hemY + 1]]);
      // The hands hang out past its edges.
      case "back": return minus(polygon([[l + 1, top], [r, top], [r + 1, hemY + 1], [l, hemY + 1]]),
        both(minus(cols(0, WIDTH), cols(l + 2, r - 2)), rect(0, frame.waistY, WIDTH, frame.waistY + 1)));
      case "frontQuarter": return polygon([[l + 2, top], [r, top], [r + 2.6, hemY + 1], [l + 1, hemY + 1]]);
      case "backQuarter": return polygon([[l + 2.4, top], [r, top], [r + 1.6, hemY + 1], [l + 2, hemY + 1]]);
      case "side": return polygon([[r - 2, top], [r, top], [r + 2.6, hemY + 1], [r - 2.6, hemY + 1]]);
    }
  };
  const fall: Draw = (pen, frame) => {
    const cloth = back(frame);
    lit(pen, cloth, color, 3);
    if (trim) pen.fill(both(cloth, row(hemY)), ink(trim, BASE));
  };
  if (view === "front" || view === "frontQuarter") return { hairBack: fall, armwear: over };
  return { armwear: (pen, frame) => { fall(pen, frame); over(pen, frame); } };
};
/** From the back of the shoulders to the ankles, the chest left clear. */
export const cape = cloakTo(28, false);
/** Closed over the shoulders, to the ankles; and a short one, to the hands. */
export const cloak = cloakTo(28, true), mantle = cloakTo(24, true);

/** Over the shoulders and elbows, to a point front and back. */
export const shawl: Garment = (view, { color, trim }) => ({
  armwear: (pen, frame) => {
    const { collarY, middle } = frame;
    const point = view === "side" ? () => false : polygon([[middle - 3, collarY + 2], [middle + 3, collarY + 2], [middle, collarY + 6]]);
    const cloth = union(shoulders(frame, collarY + 2), point);
    lit(pen, cloth, color, 3);
    if (trim) pen.fill(both(cloth, underside(cloth, 1)), ink(trim, BASE));
  },
});

/** Thick round the neck and over the shoulders, its lower edge ragged. */
export const pelt: Garment = (_view, { color }) => ({
  armwear: (pen, frame) => {
    const ragged: Mask = (x, y) => y < frame.collarY + 2 || x % 3 !== 0;
    const fur = both(shoulders(frame, frame.collarY + 2), ragged);
    pen.fill(fur, ink(color, BASE));
    pen.shade(row(frame.collarY), LIGHT, color);
    pen.shade(underside(fur, 1), SHADOW, color);
  },
});

/** A band of cloth round the neck, knotted in front. */
export const neckcloth: Garment = (view, { color }) => ({
  armwear: (pen, frame) => {
    const { collarY, middle } = frame, [l, r] = columns(frame.torso, collarY, WIDTH);
    const band = rect(l, collarY, r, collarY + 1);
    const x = view === "side" ? l : middle - 1, knot = fromBehind(view) ? () => false : rect(x, collarY + 2, x + 1, collarY + 3);
    const cloth = union(band, knot);
    pen.fill(cloth, ink(color, BASE));
    pen.shade(row(collarY + 1), SHADOW, color);
    pen.shade(knot, BASE);
    pen.bare(cloth);
  },
});

/** A round plate on each shoulder. */
export const pads: Garment = (view, { color }) => ({
  armwear: (pen, frame) => {
    const arms = both(shoulders(frame, frame.collarY + 1), view === "side" ? cols(13, 18) : grow(frame.arms));
    pen.fill(arms, ink(color, BASE));
    pen.shade(row(frame.collarY), LIGHT, color);
    pen.shade(farSide(arms, 1), SHADOW, color);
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

/** Over one shoulder and down to the other hip: a rope, a scabbard's belt, or `trim` for the bottles in it. */
export const strap: Garment = (view, { color, trim }) => ({
  armwear: (pen, frame) => {
    const { torso, collarY, waistY } = frame, [l, r] = columns(torso, waistY, WIDTH);
    // From our right shoulder in front, so from our left behind.
    const [top, low] = fromBehind(view) ? [l - 1, r] : [r, l - 1];
    const along = (y: number) => top + ((low - top) * (y - collarY)) / (waistY - collarY);
    const band: Mask = (x, y) => y >= collarY && y <= waistY && Math.abs(x - along(y)) <= 1 && torso(x, y);
    pen.fill(band, ink(color, BASE));
    pen.shade((x, y) => x > along(y), SHADOW, color);
    if (trim && !fromBehind(view)) for (const y of [collarY + 1, collarY + 3]) pen.dot(Math.round(along(y)), y, ink(trim, LIGHT));
    pen.bare(band);
  },
});
