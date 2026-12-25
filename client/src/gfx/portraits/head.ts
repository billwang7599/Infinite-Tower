/**
 * A young face's lower half, to the proportions measured on the reference: the far cheek one smooth line running into a
 * small chin that sits under the middle of the eyes, a short turn, then the jaw rising at a slant to the ear; the neck
 * slim and upright, set back under the jaw, with only a thin shadow where the two meet.
 */
import type { Ramp } from "../look/palette.js";
import { trace, type Canvas, type Mask, type Path } from "./canvas.js";

/** Where the chin ends and the near jaw begins, across; and the ear's foot, above which the cheek only turns softly. */
const CHIN_TO = 35, EAR_FOOT = 33;

export interface Jaw {
  skin: Ramp;
  /** The strong line under the chin and down the far cheek. */
  line: string;
  face: Path;
  neck: Path;
}

/** Under the collar: drawn before the clothes that stand round it. */
export function drawNeck(c: Canvas, { skin, line, face, neck }: Jaw): Mask {
  const mask = c.fill(neck, skin[3]);
  const cast = (dx: number, dy: number) => c.cover(trace(face, true).map(([x, y]) => [x + dx, y + dy] as const));
  c.paint(cast(1.4, 3), skin[2], mask);
  // The far side of the neck turns away from the light.
  mask.forEach((on, i) => {
    const x = i % c.width;
    if (on && x > 1 && (!mask[i - 1] || !mask[i - 2] || !mask[i - 3])) c.pixels[i] = skin[2];
  });
  c.edge(mask, skin[1], "right");
  c.edge(mask, line, "left");
  return mask;
}

/** Over the collar. */
export function drawFace(c: Canvas, { skin, line, face }: Jaw): Mask {
  const mask = c.fill(face, skin[3]);
  c.edge(mask, skin[1]);
  mask.forEach((on, i) => {
    if (!on || c.pixels[i] !== skin[1]) return;
    if (i % c.width < CHIN_TO) c.pixels[i] = line;
    else if (Math.floor(i / c.width) < EAR_FOOT) c.pixels[i] = skin[2];
  });
  return mask;
}
