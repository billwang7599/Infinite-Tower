/**
 * The plain face townspeople are drawn from, read off the original sprite cell by cell: low almond eyes tucked under
 * the hair, a nose of three soft pixels, a small pink mouth, and a near jaw that is only a broad soft shade.
 * The far side sits two pixels lower everywhere: lash, lid, brow and (each bust's own) fringe lean together.
 */
import type { Ramp } from "../look/palette.js";
import type { Canvas, Mask } from "./canvas.js";
import { rowSpans, type TiltedHead } from "./head.js";

/** Lash `k` and its warm outer end `K`, lid `r`/`q` and its shaded end `R`, white `w` shaded `s`, iris from its pupil `p` and dark `d` to lit `L`; from the row over the lid. */
const EYES = {
  /** The sprite's own, as tall as the player's. */
  almond: {
    near: ["..qrrRRR.", "..kkkkkK.", ".kkkkkkKK", ".rksdwddK", "..wsdpdd.", "..wsdpdi.", "..wwidii.", "..qwlLl..", "...qrrr.."],
    far: [".RRrq.", ".kkkk.", "KkkkkK", "ksdwd.", "kwdpd.", "qwidi.", "..lLq.", "..rr.."],
  },
  /** Old lids: a fold above, and a row lower on the iris. */
  heavy: {
    near: ["..rrrrr..", "..qqqqqr.", ".kkkkkkKK", ".rksdwddK", "..wsdpdd.", "..wwidii.", "..qwlLl..", "...qrrr.."],
    far: [".rrrr.", ".qqqq.", "KkkkkK", "ksdwd.", "kwdpd.", "qwidi.", "..lLq.", "..rr.."],
  },
} as const;

/** Close over the lash, on the same lean; the row over the lid is the last. */
const BROWS = {
  strong: { near: ["..bbbbb..", ".bbbbbbb."], far: ["bbbb..", "bbbbb."] },
} as const;

export interface PlainFace {
  eyes: keyof typeof EYES;
  iris: Ramp;
  skin: Ramp;
  lash: string;
  /** The lash's warm outer end. */
  lashEnd: string;
  /** The lid's shaded end, if not as dark. */
  lid?: string;
  /** Only where the hair leaves the brow bare. */
  brows?: keyof typeof BROWS;
  brow?: string;
}

/** The head over the collar: its far cheek a strong line, its near jaw a soft band. */
export function drawPlainHead(c: Canvas, { skin, line, face, chinTo }: TiltedHead): Mask {
  const mask: Mask = new Uint8Array(c.width * c.height), spans = rowSpans(face);
  spans.forEach(([from, to], dy) => {
    const y = face.top + dy;
    for (let x = from; x <= to; x++) {
      mask[y * c.width + x] = 1;
      c.dot(x, y, skin[3]);
    }
    c.dot(from, y, line);
    c.dot(to, y, skin[1]);
  });
  const last = spans.at(-1)!, bottom = face.top + spans.length - 1;
  for (let x = last[0]; x <= last[1]; x++) c.dot(x, bottom, x <= chinTo ? line : skin[1]);
  return mask;
}

export function drawPlainFeatures(c: Canvas, { eyes, iris, skin, lash, lashEnd, lid = lashEnd, brows, brow = lash }: PlainFace): void {
  const key = { k: lash, K: lashEnd, R: lid, w: "#ffffff", s: "#a9c4e0", r: skin[1], q: skin[2], p: iris[0], d: iris[1], i: iris[2], l: iris[3], L: iris[4], b: brow };
  const { near, far } = EYES[eyes];
  c.stamp(30, 32 - near.length + 1, near, key);
  c.stamp(21, 33 - far.length + 1, far, key);
  if (brows) {
    c.stamp(30, 32 - near.length - 1, BROWS[brows].near, key);
    c.stamp(22, 33 - far.length - 1, BROWS[brows].far, key);
  }
  c.stamp(26, 33, ["q.", "q.", ".r"], key);
}

/** The fringe's shadow: the first pixel of brow under it, above the lids. */
export function shadeBrow(c: Canvas, skin: Ramp, hair: Mask): void {
  for (let i = 18 * c.width; i < 26 * c.width; i++) if (c.pixels[i] === skin[3] && hair[i - c.width]) c.pixels[i] = skin[2];
}
