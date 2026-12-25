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

/** A face given row by row, since at this size one pixel is a jaw corner: its top row, then the first and last pixel of each. */
export interface FaceRows { top: number; rows: string }

/** The player's face, and the measure for everyone's: smaller, or with a narrower chin, a head looks shrunk on its shoulders. */
export const PLAYER_FACE: FaceRows = {
  top: 18,
  rows: `22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 21-43 21-43 21-43 22-43 22-43 22-43 22-43 22-42 22-42 22-41
    23-40 24-39 25-38 26-37 28-36 29-34`,
};

/** A head tilted to the far side: the face, and the slim neck set back under it. */
export interface TiltedHead {
  skin: Ramp;
  /** The strong line down the far cheek and round the chin. */
  line: string;
  face: FaceRows;
  /** Where the chin ends, across; the near jaw beyond it has a softer line. */
  chinTo: number;
  neck: Path;
  /** The jaw's shadow on the neck. */
  shade: Path;
}

export const rowSpans = ({ rows }: FaceRows): (readonly [from: number, to: number])[] =>
  rows.trim().split(/\s+/).map((row) => row.split("-").map(Number) as [number, number]);

/** Under the collar. */
export function drawTiltedNeck(c: Canvas, { skin, neck, shade }: TiltedHead): Mask {
  const mask = c.fill(neck, skin[3]);
  c.fill(shade, skin[2], mask);
  c.edge(mask, skin[1], "right");
  c.edge(mask, skin[1], "left");
  return mask;
}

/** Over the collar; `brow` is the hair's shadow on the forehead. */
export function drawTiltedFace(c: Canvas, { skin, line, face, chinTo }: TiltedHead, brow: Path): Mask {
  const mask: Mask = new Uint8Array(c.width * c.height);
  rowSpans(face).forEach(([from, to], dy) => mask.fill(1, (face.top + dy) * c.width + from, (face.top + dy) * c.width + to + 1));
  c.paint(mask, skin[3]);
  c.fill(brow, skin[2], mask);
  for (const side of ["right", "down", "left"] as const) c.edge(mask, skin[1], side);
  mask.forEach((on, i) => { if (on && c.pixels[i] === skin[1] && i % c.width <= chinTo) c.pixels[i] = line; });
  return mask;
}
