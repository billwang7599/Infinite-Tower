/** Hob, the butcher: a big cheerful man past fifty, bull-necked and stubbled, in a leather apron with his knives in it. */
import { Canvas } from "../canvas.js";
import { FOLK } from "../folk-a.js";
import { locks, softenSeams } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { CLOTH, EYES, HAIRS } from "../ramps.js";

const { chalk } = CLOTH, { ruddy: skin, crimson, apron, steel } = FOLK;
const hair = HAIRS.brown, iris = EYES.blue;

/** Broad and square: a heavy jaw whose corner stands under the ear. */
export const hobHead: TiltedHead = {
  skin, line: "#8c3530",
  face: {
    top: 13,
    rows: `21-46 21-46 21-46 21-46 21-46 21-46 21-46 21-46 21-46 21-46 21-46 21-46 21-46 20-46 20-46 20-46 20-46 20-46 20-46 20-46
      20-46 20-46 20-46 20-46 20-46 20-46 20-46 21-46 21-45 22-44 23-43 24-42 26-40 28-38`,
  },
  chinTo: 37,
  neck: "30,38 30,46 28,54 31,62 47,60 53,52 49.6,47 49,36 44,32",
  shade: "26,38 28,47 27,60 36,60 39,54 45,50.6 48.6,45 51,36 48,30",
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

  const neck = drawTiltedNeck(c, hobHead);
  // The jaw's own dark, so the big neck stays behind it.
  c.fill("28,44 30,49.4 37,49.6 44,46 47,40 50,36 44,34", skin[1], neck);
  // A red kerchief knotted at the throat.
  const scarf = c.fill("26,49 30,53 36,55 44,53 51,46 54,48 53,54 46,60 36,62 28,59 24,54", crimson[3]);
  c.fill("25,53 31,58 38,60 47,57 54,50 53,55 46,60 36,62 28,59", crimson[2], scarf);
  c.line("29,55 36,57.6 45,55", crimson[2], scarf);
  c.line("44,56 50,51", crimson[1], scarf);
  c.edge(scarf, crimson[0]);
  c.line("27,51 31,54.4 35,55.6", crimson[4], scarf);
  const ends = c.fill("29,57 25,59 23,65 27,63.6 29,67 32,62 33,59", crimson[3]);
  c.fill("30,59 32,60 30,67 28,64", crimson[2], ends);
  c.edge(ends, crimson[0]);
  const knot = c.fill("28,55.6 33,55.6 34,60 29,60", crimson[3]);
  c.edge(knot, crimson[0]);
  c.dot(30, 57, crimson[4]);

  const head = drawTiltedFace(c, hobHead, "20,10 48,10 48,22 45,22 43,18 36,16 28,16 22,19");
  // The jaw's stubble, up to the sideburn and over the lip.
  const beard = "#dcab96", dark = "#c8917e";
  c.fill("20,39 22,37 28,36 35,36 38,39 41,37 43.6,32 44,27 47,27 47,41 38,48 27,48 20,43", beard, head);
  c.fill("47,31 47,42 39,48 29,48 31,46 38,44.6 43,40 45,34", dark, head);
  c.edge(head, skin[1], "right");
  c.edge(head, hobHead.line, "down");
  c.edge(head, hobHead.line, "left");

  const key = {
    k: "#2b1216", w: "#ffffff", s: "#c3cfe2", p: iris[0], d: iris[1], i: iris[2], l: iris[4], r: skin[1], q: skin[2], h: skin[4], H: skin[5],
    b: hair[2], B: hair[1], t: "#fff6ea", T: "#d9c3b8", m: "#5b161c", M: "#a23b40", c: "#ee9d86",
  };
  // Bushy brows, wide-open eyes, laughter lines.
  c.stamp(30, 20, [
    "...bbbbb..",
    ".bbbbbbbBb",
    "BbBBB.BBBB",
    "..........",
    "...qqqqq..",
    "..kkkkkkk.",
    ".kwsddwskq",
    "..wdpddw.r",
    "..widpiwq.",
    "..wwllwr.r",
    "...rrrr...",
    "...qqqqq..",
  ], key);
  c.stamp(20, 21, [
    "..bbb..",
    ".bbbbb.",
    ".BBbBbB",
    ".......",
    "..qqqq.",
    ".kkkkkk",
    ".wddwsk",
    ".wdpdw.",
    ".wipiw.",
    ".wwlwr.",
    "..rrr..",
    ".......",
  ], key);
  c.fill("35,33 40,32 42,34 39,36 36,36", key.c, head);
  c.line("27,17.6 30,18.4 36,18.4 41,17.6", skin[2], head);
  // A big blunt nose, red at the tip, and the fold a lifetime of grinning leaves beside it.
  c.stamp(20, 29, ["....hq..", "....hq..", "...hhq..", "..hHhcq.", ".hhhccqr", ".cccccqr", ".rcqqcr.", "..r..r.."], key);
  c.line("29,33.6 32,34.6 35.4,36.4", skin[1], head);
  // The grin.
  c.stamp(24, 37, [
    "r.........mr",
    "MmmmmmmmmmMr",
    ".mtttttttTm.",
    ".mttttttTm..",
    "..mttttTm...",
    "...MMMMM....",
    "....rrr.....",
  ], key);

  const ear = c.fill("45,25 48,22.6 51,24.6 50.6,30 48,35 45,34", skin[3]);
  c.edge(ear, skin[1]);
  c.stamp(47, 26, ["qq", ".r", ".r", "r.", "q."], key);

  // Hair: cropped, gone back at both temples, one stubborn tuft left in the middle.
  const cap = c.fill("20.6,20 20.4,14.6 23.4,10.4 29,7.6 36,6.4 43.6,7.6 48.6,11 51,17 50.6,23 48.6,24 47,32 45,31 44.8,22 43.6,17 40.6,13 37,13.4 34,16 30.6,15.4 28,12.4 24.6,13.4 22.6,20", hair[2]);
  const crop = locks(c, hair, [
    { through: "46,11 49.2,17 47.6,27", wide: 4.6, tone: 2, seam: 1 },
    { through: "41,12 46,14 47,24", wide: 5, tone: 2, seam: 1, shine: [0.3, 0.5, 3] },
    { through: "37,13.6 42,9.4 48,12", wide: 5, tone: 3, seam: 2, shade: "right", shine: [0.2, 0.5] },
    { through: "34,15 36,10 43,8", wide: 5, tone: 3, seam: 2, shade: "right", shine: [0.25, 0.55] },
    { through: "31,14.6 31.6,9.6 38,7.4", wide: 5, tone: 3, seam: 1, shine: [0.25, 0.55] },
    { through: "27,13 28,9.6 33,8", wide: 4.4, tone: 3, seam: 2, shine: [0.2, 0.6] },
    { through: "24,13 22,15.6 21.8,21", wide: 3.4, tone: 2, seam: 1 },
  ], cap);
  softenSeams(c, hair, crop);
  c.rim(crop, hair[0]);
  return c;
}
