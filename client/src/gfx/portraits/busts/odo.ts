/** Odo, keeper of the roll: a stooped archivist who sleeps too little, ink on his face, a quill always behind his ear. */
import { Canvas } from "../canvas.js";
import { drawFeatures } from "../features.js";
import { FOLK } from "../folk-a.js";
import { locks, softenSeams } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { CLOTH, EYES, HAIRS, METAL, SKIN } from "../ramps.js";

const { chalk, linen } = CLOTH, { gold } = METAL, { soot } = FOLK;
const hair = HAIRS.brown, skin = SKIN.porcelain, iris = EYES.violet;

/** Long and thin. */
export const odoHead: TiltedHead = {
  skin, line: "#9c4d5a",
  face: {
    top: 15,
    rows: `22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 21-42 21-42 21-42 22-42 22-42 22-42 22-42
      22-42 22-42 22-42 23-42 24-41 25-40 26-39 27-38 28-37 30-35`,
  },
  chinTo: 35,
  neck: "32,38 33.4,46 33,60 41,60 43,52 41.6,46 41.6,36 38,34",
  shade: "28,35 32,47 32,57 35,57 35.6,48 39,43 42,38 43,32",
};

export function odo(): Canvas {
  const c = new Canvas(72, 72);

  // Round, stooped shoulders in a black gown.
  const gown = c.fill("28,49 19,51 13,56 9,72! 64,72! 62,57 56,50 46,47", soot[2]);
  c.fill("17,54 13,59 12,72! 17,72! 18,61 21,55", soot[3], gown);
  c.fill("51,52 57,54 61,61 60,72! 57,72! 56,61", soot[3], gown);
  c.line("24,57 22,63 22,72", soot[0], gown);
  c.line("51,57 53,63 52,72", soot[0], gown);
  c.line("56,54 60,60", soot[4], gown);
  c.edge(gown, soot[0]);

  drawTiltedNeck(c, odoHead);
  // A limp linen collar, inked at the edge.
  const back = c.fill("41,45 45,42 48,45 47,52 42,53", linen[2]);
  c.edge(back, linen[0]);
  const right = c.fill("35,58 40,54 44,48 47,43.6 50,47 49,54 43,60 37,63", linen[4]);
  c.fill("38,62 45,56 49,50 49,54 43,60 37,63", linen[2], right);
  c.edge(right, linen[0]);
  const left = c.fill("30,49 32,54 35,58 33,63 27,60 25,54 27,50", linen[4]);
  c.fill("25,55 30,59 34,61 33,63 27,61", linen[2], left);
  c.edge(left, linen[0]);
  c.stamp(45, 54, ["ii", ".i"], { i: "#3a3560" });
  // Gold bands down the gown's front, and the archive's key.
  for (const [a, b] of [["27,60 27,64 26,72", 3], ["28,61 28,65 27,72", 2], ["42,61 43,65 44,72", 3], ["43,60 44,65 45,72", 2]] as const) c.line(a, gold[b], gown);
  c.line("30,63 34,66", gold[2]);
  c.line("40,62 36,66", gold[2]);
  c.stamp(33, 64, [".gy.", "g..G", "g..G", ".gG.", ".gG."], { g: gold[3], y: gold[5], G: gold[2] });

  drawTiltedFace(c, odoHead, "20,12 46,12 45,30 42,27 38,24 32,23 26,24 21,27");
  const key = { r: skin[1], q: skin[2], m: "#94505c", u: "#dfb3bd", n: "#3a3560", N: "#7d76a0" };
  // Brows that climb in the middle, lids half shut, the shadows of a man who reads by candle.
  drawFeatures(c, { iris, skin, line: odoHead.line, lids: "heavy", brows: "worried", nose: "straight", lash: "#3a2230", lid: "#8d6478", brow: [hair[2], hair[2]] });
  c.stamp(33, 31, ["uuuu"], key);
  c.stamp(23, 33, ["uuu"], key);
  c.stamp(28, 39, ["mmmmm", ".qq.."], key);
  // Ink, from a hand he keeps leaning on.
  c.stamp(37, 36, ["Nn.", ".nn", ".N."], key);

  // Hair: fine, flat and overdue a cut, with a stray tuft at the crown.
  const cap = c.fill("20.6,28 19.6,20 21.6,14.4 26,10.4 32,8.4 38.4,8.4 44.4,10.6 48.4,15 50,21 49.4,29 47.6,31 46,25 44,25 42,21 34,19 26,20 23,25", hair[2]);
  const mop = locks(c, hair, [
    { through: "43,13 49,20 48.6,33", wide: 5.4, tone: 1, seam: 0 },
    { through: "39,11 46,16 46.4,27", wide: 6, tone: 2, seam: 1, shine: [0.35, 0.55] },
    { through: "39,10.6 44,16 43.6,28", wide: 6, tone: 3, seam: 1, shine: [0.35, 0.55] },
    { through: "41,11 40,17 36,24.6", wide: 6, tone: 2, seam: 1, shade: "left", shine: [0.4, 0.6] },
    { through: "40,10.6 35,16 29,24", wide: 7, tone: 3, seam: 1, shade: "right", shine: [0.3, 0.55] },
    { through: "39,10 30,12.6 24,23", wide: 7, tone: 3, seam: 1, shade: "right", shine: [0.3, 0.55] },
    { through: "36,9.6 25,12.6 21.4,29", wide: 5.4, tone: 3, seam: 1, shine: [0.3, 0.5] },
  ], cap);
  softenSeams(c, hair, mop);
  const tuft = locks(c, hair, [{ through: "42,11 45,8 48.4,8.4", wide: 3, tone: 3, seam: 1 }], mop);
  c.rim(tuft, hair[0]);

  // The quill.
  const quill = c.fill("43,28 48,22 54,14 61,8 64,8 63,14 57,21 50,26", chalk[4]);
  c.fill("48,25 55,18 63,10 63,14 57,21 50,26", chalk[2], quill);
  c.edge(quill, chalk[0]);
  c.line("47,25 55,16 62,9", chalk[1]);
  c.dot(58, 19, chalk[0]); c.dot(57, 18, chalk[0]); c.dot(53, 24, chalk[0]); c.dot(52, 23, chalk[0]);

  const ear = c.fill("42,27 45.6,24.6 48.4,27 47.4,34 43.6,37", skin[3]);
  c.edge(ear, skin[1]);
  c.stamp(44, 28, ["qqq", "..r", ".r.", ".r.", "r.."], key);
  return c;
}
