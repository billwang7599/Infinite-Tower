/** The tunic everyone wears in the overworld, at a bust's size: far sleeve, chest and near sleeve, before any collar. */
import type { Ramp } from "../look/palette.js";
import type { Canvas, Mask, Path } from "./canvas.js";

/** Where the shoulders spread from: under the neck. */
const MIDDLE = 35;

/** A path made wider or narrower about the neck, for a bigger or slighter body. */
export const widen = (path: Path, by: number): Path =>
  path.trim().split(/\s+/).map((word) => {
    const [x, y] = word.split(",");
    return `${MIDDLE + (Number(x) - MIDDLE) * by},${y}`;
  }).join(" ");

export interface Tunic { chest: Mask; near: Mask; far: Mask }

/** Drawn in `cloth`, its shoulder seams piped in `trim`; `build` is 1 for a medium body. */
export function tunic(c: Canvas, cloth: Ramp, trim: Ramp, build = 1): Tunic {
  const w = (path: Path) => widen(path, build);
  const far = c.fill(w("25,49 17,52 11,57 8,64 6,72! 24,72! 25,60"), cloth[2]);
  c.fill(w("19,52 13,57 10,64 9,72! 14,72! 15,64 20,57"), cloth[3], far);
  c.line(w("21,60 18,66 17,72"), cloth[1], far);
  c.edge(far, cloth[0]);

  const chest = c.fill(w("27,49 21,53 19,61 20,72! 58,72! 59,61 56,52 47,48"), cloth[3]);
  c.fill(w("19,58 23,54 25,62 25,72! 20,72!"), cloth[1], chest);
  c.fill(w("24,54 27,60 28,72! 24,72!"), cloth[2], chest);
  c.fill(w("38,58 44,57 47,61 44,65 38,64"), cloth[4], chest);
  c.fill(w("52,54 60,56 59,72! 48,72! 52,65"), cloth[2], chest);
  c.line(w("52,64 47,68 38,70"), cloth[2], chest);
  c.line(w("53,67 48,71 42,72"), cloth[1], chest);
  c.line(w("51,60 47,64"), cloth[2], chest);
  c.edge(chest, cloth[0]);

  const near = c.fill(w("50,52 58,53 64,58 68,65 69,72! 50,72! 49,62"), cloth[3]);
  c.fill(w("49,58 53,64 54,72! 50,72!"), cloth[1], near);
  c.fill(w("53,64 56,68 57,72! 54,72!"), cloth[2], near);
  c.fill(w("55,54 60,56 64,61 63,64 58,59"), cloth[4], near);
  c.line(w("66,65 61,68 59,72"), cloth[2], near);
  c.line(w("60,63 58,66"), cloth[2], near);
  c.edge(near, cloth[0]);
  c.line(w("51,53 49.6,58 49.6,64 50.6,71"), trim[2]);
  c.line(w("51,53 49.8,57"), trim[4]);
  return { chest, near, far };
}
