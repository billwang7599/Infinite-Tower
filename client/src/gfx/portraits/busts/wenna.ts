/** Wenna, the castle's cook: round, rosy and always talking, a red kerchief knotted at her nape and a spoon to hand. */
import { Canvas } from "../canvas.js";
import { drawFeatures } from "../features.js";
import { FOLK } from "../folk-a.js";
import { locks, softenSeams } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { CLOTH, EYES, HAIRS } from "../ramps.js";

const { chalk, linen } = CLOTH, { ruddy: skin, crimson, apron } = FOLK;
const hair = HAIRS.brown, iris = EYES.teal;

/** All curves: a round cheek and a full chin. */
export const wennaHead: TiltedHead = {
  skin, line: "#a34540",
  face: {
    top: 15,
    rows: `22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 21-44 21-44 21-44 21-44 21-44 21-44 21-44
      21-44 21-43 21-42 21-41 22-40 23-39 24-38 25-37 27-35`,
  },
  chinTo: 35,
  neck: "30,38 31,44 31,49 31,56 45,56 47,49 45,43 44.6,34 40,32",
  shade: "28,42 31,49 30,58 34,58 36,51.6 42,48.6 46,43 46,32",
};

export function wenna(): Canvas {
  const c = new Canvas(72, 72);
  c.rim(locks(c, hair, [
    { through: "46,18 48.6,28 46.4,44", wide: 8, root: 0.9, belly: 0.6, tone: 1, seam: 0 },
    { through: "22,24 20.8,33 22.4,43", wide: 5, root: 0.9, belly: 0.6, tone: 1, seam: 0 },
  ]), hair[0]);

  // A broad white dress, its sleeves gathered.
  const dress = c.fill("27,50 17,52 8,58 4,66 4,72! 70,72! 69,63 63,55 54,51 46,49", chalk[3]);
  c.fill("15,54 9,60 7,67 12,65 18,58", chalk[4], dress);
  c.fill("52,54 60,56 66,63 64,68 58,62", chalk[4], dress);
  c.line("18,58 15,64 16,72", chalk[2], dress);
  c.line("12,60 10,66", chalk[2], dress);
  c.line("55,60 59,66 59,72", chalk[2], dress);
  c.line("61,60 64,66 64,72", chalk[2], dress);
  c.line("50,58 53,64", chalk[2], dress);
  c.edge(dress, chalk[0]);
  // The red apron, a wooden spoon in its bib.
  const bib = c.fill("23,62 36,64 49,61 52,72! 20,72!", crimson[3]);
  c.fill("23,62 28,63 26,72! 20,72!", crimson[2], bib);
  c.fill("44,63 49,61 52,72! 46,72!", crimson[2], bib);
  c.edge(bib, crimson[0]);
  c.line("24,63.4 36,65.4 48.4,62.4", crimson[5], bib);
  for (const path of ["48,63 50,57 53,51 56,52 53.4,58 51.4,64", "23,64 20,58 20,53 23,52 24,58 26.4,64"]) {
    const strap = c.fill(path, crimson[3]);
    c.edge(strap, crimson[0]);
  }

  const neck = drawTiltedNeck(c, wennaHead);
  // The second chin.
  c.fill("27,42 30,46.6 35,47.6 40,46 45,41 46,36 40,38", skin[3], neck);
  c.line("31,47 35,48 40,46.6 43,44", skin[2], neck);
  // A plain wide collar.
  const right = c.fill("34,61 41,57 46,52 48,46.6 53,49 54,55 47,62 38,66", linen[4]);
  c.fill("37,65 46,60 53,52 54,55 47,62 38,66", linen[2], right);
  c.edge(right, linen[0]);
  const left = c.fill("29,49 31,55 34,61 32,66 25,62 22,55 25,50", linen[4]);
  c.fill("22,57 28,62 33,64 32,66 25,63", linen[2], left);
  c.edge(left, linen[0]);
  const spoon = c.fill("40,52 43,50.6 46,53 45.4,57.6 42,59 39.6,56", apron[4]);
  c.fill("42,53 44.6,54 44,57 42,57", apron[2], spoon);
  c.edge(spoon, apron[0]);
  c.stamp(41, 58, ["kaak", "kaak", "kaAk", "kaAk", "kaAk", "kaAk"], { k: apron[0], a: apron[4], A: apron[3] });

  drawTiltedFace(c, wennaHead, "20,13 47,13 46,27 42,24.6 36,22.4 28,22.4 21,25");
  const key = { q: skin[2], m: "#8f2f33", w: "#fff8ee", t: "#d8615c", c: "#f4ab95" };
  drawFeatures(c, { iris, skin, line: wennaHead.line, lids: "round", brows: "arched", nose: "small", lash: "#2b1618", brow: [hair[2], hair[2]] });
  // Rosy cheeks, and a smile mid-sentence.
  c.stamp(35, 34, [".ccc.", "ccccc", ".ccc."], key);
  c.stamp(22, 36, ["cc", "cc"], key);
  c.stamp(27, 37, ["m.....m", ".mmmmm.", ".mwwwm.", "..mtm.."], key);

  // The bob, turned under at the jaw, showing beneath the kerchief.
  const cap = c.fill("20,28 19.4,22 22,18 34,17 46,18 50,24 50,34 47.6,42 43,42 43.6,33 43.6,27 40,23 32,22 25,22.6 23,28 22.4,38 20,38", hair[2]);
  const bob = locks(c, hair, [
    { through: "46,17 49,26 48.6,34 44.6,44", wide: 6, root: 0.8, belly: 0.6, tone: 2, seam: 0, shine: [0.35, 0.5] },
    { through: "42,17 45.4,25 46,33 43,43", wide: 6, root: 0.8, belly: 0.6, tone: 3, seam: 1, shine: [0.35, 0.55] },
    { through: "37,16 39,20 42,25.6", wide: 5.4, root: 0.9, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "33,16 33.4,20 36,24", wide: 5.4, root: 0.9, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "30,16 28,20 28.6,24", wide: 5.4, root: 0.9, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "26,16 22.4,22 21,31 22,42", wide: 4.6, root: 0.8, tone: 3, seam: 1, shine: [0.25, 0.45] },
  ], cap);
  softenSeams(c, hair, bob);
  c.rim(bob, hair[0]);
  // The kerchief: tight over the skull from the brow to the nape, knotted there, its corner and two ends hanging.
  const tails = locks(c, crimson, [
    { through: "50,27 53,33 52,41", wide: 5.4, root: 0.5, tone: 2, seam: 0 },
    { through: "50,27 56,30 59,37", wide: 5, root: 0.5, tone: 3, seam: 0, shine: [0.4, 0.6] },
  ]);
  c.rim(tails, crimson[0]);
  const kerchief = c.fill("20,20.6 20.6,15.4 24.6,10.6 30.6,8 37.6,7.7 44.6,9.8 49.6,14 51.6,20 51.6,27 49,29.6 46.6,25 42,19.6 36,17 28,17", crimson[3]);
  c.fill("42,8.6 49,13 51.6,20 51.6,27 49,29 48,22 45,15", crimson[2], kerchief);
  c.fill("23,14 28,10.4 35,9.4 31,12 26,15.6", crimson[4], kerchief);
  // Folds, all pulling to the knot.
  c.line("33,8.6 41,12 47,18.6 50,27", crimson[1], kerchief);
  c.line("29,13.6 38,14 45,18.6 49.4,26", crimson[2], kerchief);
  c.line("21,19 28,15.8 36,15.8 42.6,18.4 47,23.6 49.4,28", crimson[1], kerchief);
  for (const [x, y] of [[25, 13], [31, 11], [37, 11], [34, 14], [43, 15], [40, 9], [46, 13]] as const) c.dot(x, y, crimson[5], kerchief);
  c.edge(kerchief, crimson[0]);
  const knot = c.fill("48,25 51.6,24.4 53.6,27 52,30.4 48.6,30", crimson[3]);
  c.dot(50, 26, crimson[4], knot);
  c.edge(knot, crimson[0]);
  return c;
}
