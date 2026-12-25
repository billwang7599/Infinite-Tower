/** Hob, the butcher: a big cheerful man past fifty, thick-browed, in a leather apron with his knives in it. */
import { Canvas } from "../canvas.js";
import { FOLK } from "../folk-a.js";
import { locks, softenSeams } from "../hair.js";
import { drawTiltedNeck, type TiltedHead } from "../head.js";
import { drawPlainFeatures, drawPlainHead, shadeBrow } from "../plain-face.js";
import { CLOTH, EYES, HAIRS } from "../ramps.js";

const { chalk } = CLOTH, { ruddy: skin, crimson, apron, steel } = FOLK;
const hair = HAIRS.brown, iris = EYES.blue;

/** Broad: a pixel wider than the player's, chin and all. */
export const hobHead: TiltedHead = {
  skin, line: "#8c3530",
  face: {
    top: 18,
    rows: `22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 21-44 21-44 21-44 22-44 22-44 22-44 22-44 22-43 22-43 22-42
      23-41 24-40 25-39 26-38 28-37 29-35`,
  },
  chinTo: 35,
  neck: "32,38 32.6,44 31,52 33,56 45,55 50,49 47,45 46.4,38 43,32",
  shade: "30,35 32,46 31,57 35,57 36.4,48 41,44.6 45,40 47,36 46,30",
};

export function hob(): Canvas {
  const c = new Canvas(72, 72);

  // The shirt: two big round shoulders.
  const far = c.fill("28,49 16,52 7,57 2,64 1,72! 26,72! 28,60", chalk[3]);
  c.fill("17,54 9,58 5,65 5,72! 11,72! 12,64 19,57", chalk[4], far);
  c.fill("22,58 26,58 26,72! 20,72!", chalk[2], far);
  c.line("17,59 14,65 15,72", chalk[2], far);
  c.edge(far, chalk[0]);
  const chest = c.fill("28,49 20,55 19,72! 56,72! 58,58 48,48", chalk[3]);
  c.edge(chest, chalk[0]);
  const near = c.fill("47,49 58,50 66,55 71,63 72,72! 46,72! 45,60", chalk[4]);
  c.fill("45,58 50,60 53,72! 46,72!", chalk[2], near);
  c.fill("67,58 73,62 72,72! 66,72! 68,66", chalk[3], near);
  c.fill("50,62 55,64 57,72! 52,72!", chalk[3], near);
  c.line("60,63 63,68 63,72", chalk[2], near);
  c.line("55,59 59,62", chalk[2], near);
  c.edge(near, chalk[0]);

  // The leather apron, its strap over the near shoulder.
  const bib = c.fill("22,61 34,63.4 48,61 50,72! 21,72!", apron[3]);
  c.fill("22,61 27,62 26,72! 21,72!", apron[2], bib);
  c.fill("43,62 48,61 50,72! 44,72!", apron[2], bib);
  c.edge(bib, apron[0]);
  c.line("23,62 34,64.4 47,62", apron[4], bib);
  const strap = c.fill("44,64 47,56 52,49.6 56,50.6 51,57 48,64", apron[3]);
  c.edge(strap, apron[0]);
  c.line("46,63 49,56.6 53,51", apron[4], strap);
  const strapFar = c.fill("23,64 21,57 22,51 25,50 24.6,57 27,64", apron[2]);
  c.edge(strapFar, apron[0]);
  // Knife handles standing in the bib's pocket.
  c.stamp(35, 60, [
    ".kk.......",
    "kwbk..kkk.",
    "kbbk.kssSk",
    "kbdk..kSk.",
    "kddk..kSk.",
    "kbdk..kSk.",
    "ksSk..kSk.",
    "ksSk..kSk.",
  ], { k: apron[0], w: apron[5], b: apron[4], d: apron[2], s: steel[4], S: steel[3] });
  const pocket = c.fill("27,66 43,66 43,72! 27,72!", apron[3]);
  c.edge(pocket, apron[1]);
  c.line("27.5,66.5 43,66.5", apron[4]);

  drawTiltedNeck(c, hobHead);
  // A red kerchief knotted at the throat.
  const scarf = c.fill("26,47 30,51 36,53 44,51 51,44 54,46 53,52 46,58 36,60 28,57 24,52", crimson[3]);
  c.fill("25,51 31,56 38,58 47,55 54,48 53,53 46,58 36,60 28,57", crimson[2], scarf);
  c.line("29,53 36,55.6 45,53", crimson[2], scarf);
  c.line("44,54 50,49", crimson[1], scarf);
  c.edge(scarf, crimson[0]);
  c.line("27,49 31,52.4 35,53.6", crimson[4], scarf);
  const ends = c.fill("29,55 25,57 23,63 27,61.6 29,65 32,60 33,57", crimson[3]);
  c.fill("30,57 32,58 30,65 28,62", crimson[2], ends);
  c.edge(ends, crimson[0]);
  const knot = c.fill("28,53.6 33,53.6 34,58 29,58", crimson[3]);
  c.edge(knot, crimson[0]);
  c.dot(30, 55, crimson[4]);

  const head = drawPlainHead(c, hobHead);
  // A day's stubble, one soft band round the jaw inside its line.
  const outline = c.pixels.slice();
  const soft = "#eab698";
  c.fill("23,39 27,41 33,41.4 38,39.6 42,36 44,31.6 47,31 47,42 38,47 26,47", soft, head);
  outline.forEach((p, i) => { if (head[i] && (p === hobHead.line || p === skin[1])) c.pixels[i] = p; });
  drawPlainFeatures(c, { eyes: "heavy", iris, skin, lash: "#23110f", lashEnd: "#5a2018", lid: skin[1], brow: hair[2], brows: "strong" });
  c.stamp(28, 38, ["m....m", ".mttm.", "..qq.."], { m: "#96403a", t: "#c9675c", q: skin[2] });
  // Past fifty: a fold under the near eye, a crease where he smiles.
  c.stamp(33, 33, [".sss", "....", "....", "....", ".r..", "..r.", "..r."], { s: soft, r: skin[2] });

  // The back of the head, cropped close behind the ear.
  c.rim(locks(c, hair, [
    { through: "49,16 51.4,24 48,37", wide: 6, root: 0.9, belly: 0.4, tone: 1, seam: 0 },
  ]), hair[0]);
  const ear = c.fill("45,25 48,22.6 51,24.6 50.6,30 48,35 45,34", skin[3]);
  c.edge(ear, skin[1]);
  for (const [x, y] of [[47, 26], [48, 27], [48, 28], [47, 29]] as const) c.dot(x, y, skin[2]);

  // Hair: cropped, pushed forward in short uneven tufts, the sideburn down to the ear's foot.
  const cap = c.fill("19.6,25! 18.4,19 19.4,14 23,10 29,7.4 36.6,6.4 44.4,7.6 50,11 52.8,17 52.4,23 50.4,24 46.4,25 45.4,33! 42.6,31! 42.4,22! 38,18! 24,19! 22,25!", hair[2]);
  const crop = locks(c, hair, [
    { through: "47,11 51,17 49.4,26", wide: 5.4, tone: 2, seam: 1 },
    { through: "42,12 45,18 43.8,34", wide: 4.6, tone: 2, seam: 0 },
    { through: "40,9 46.6,12 48.6,21", wide: 6, tone: 3, seam: 1, shine: [0.3, 0.55] },
    { through: "25,11 20,16 20.6,28", wide: 5, tone: 3, seam: 0, shine: [0.3, 0.5] },
    { through: "38,8.6 43,13 42,24", wide: 7, tone: 3, seam: 0, shine: [0.35, 0.6, 4] },
    { through: "34,8.6 34,14 32,20.4", wide: 6, tone: 3, seam: 0, shine: [0.3, 0.6] },
    { through: "28,9 23.6,14 24,23", wide: 6, tone: 3, seam: 0, shine: [0.35, 0.6, 4] },
    { through: "36,8.6 39,14 36.8,21.6", wide: 7.4, tone: 3, seam: 0, shine: [0.3, 0.6, 4] },
    { through: "31,8.6 27.4,14 29,22", wide: 7.4, tone: 3, seam: 0, shine: [0.35, 0.65] },
  ], cap);
  softenSeams(c, hair, crop);
  c.rim(crop, hair[0]);
  shadeBrow(c, skin, crop);
  return c;
}
