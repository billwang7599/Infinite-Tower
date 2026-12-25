/** Odo, keeper of the roll: a stooped archivist who sleeps too little, ink on his face, a quill always behind his ear. */
import { Canvas } from "../canvas.js";
import { FOLK } from "../folk-a.js";
import { locks, softenSeams } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { CLOTH, EYES, HAIRS, METAL, SKIN } from "../ramps.js";

const { chalk, linen } = CLOTH, { gold } = METAL, { soot } = FOLK;
const hair = HAIRS.brown, skin = SKIN.porcelain, iris = EYES.violet;

/** A long box of a face: straight sides, a wide flat chin. */
export const odoHead: TiltedHead = {
  skin, line: "#9c4d5a",
  face: {
    top: 15,
    rows: `22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 21-42 21-42 21-42 21-42 22-42 22-42 22-42
      22-42 22-42 22-42 22-42 23-42 23-42 23-41 23-40 24-39 25-38 26-37 27-36 28-35`,
  },
  chinTo: 35,
  neck: "32,38 33.4,46 33,60 41,60 43,52 41.6,46 41.6,36 38,34",
  shade: "28,38 32,50 32,60 35,60 35.6,51 39,46 42,41 43,32",
};

export function odo(): Canvas {
  const c = new Canvas(72, 72);

  // Round, stooped shoulders in a black gown.
  const gown = c.fill("28,52 19,54 13,59 9,72! 64,72! 62,60 56,53 46,50", soot[2]);
  c.fill("17,57 13,62 12,72! 17,72! 18,64 21,58", soot[3], gown);
  c.fill("51,55 57,57 61,64 60,72! 57,72! 56,64", soot[3], gown);
  c.line("24,60 22,66 22,72", soot[0], gown);
  c.line("51,60 53,66 52,72", soot[0], gown);
  c.line("56,57 60,63", soot[4], gown);
  c.edge(gown, soot[0]);

  drawTiltedNeck(c, odoHead);
  // A limp linen collar, inked at the edge.
  const back = c.fill("41,48 45,45 48,48 47,55 42,56", linen[2]);
  c.edge(back, linen[0]);
  const right = c.fill("35,61 40,57 44,51 47,46.6 50,50 49,57 43,63 37,66", linen[4]);
  c.fill("38,65 45,59 49,53 49,57 43,63 37,66", linen[2], right);
  c.edge(right, linen[0]);
  const left = c.fill("30,52 32,57 35,61 33,66 27,63 25,57 27,53", linen[4]);
  c.fill("25,58 30,62 34,64 33,66 27,64", linen[2], left);
  c.edge(left, linen[0]);
  c.stamp(45, 57, ["ii", ".i"], { i: "#3a3560" });
  // Gold bands down the gown's front, and the archive's key.
  for (const [a, b] of [["27,63 27,67 26,72", 3], ["28,64 28,68 27,72", 2], ["42,64 43,68 44,72", 3], ["43,63 44,68 45,72", 2]] as const) c.line(a, gold[b], gown);
  c.line("30,66 34,69", gold[2]);
  c.line("40,65 36,69", gold[2]);
  c.stamp(33, 67, [".gy.", "g..G", "g..G", ".gG.", ".gG."], { g: gold[3], y: gold[5], G: gold[2] });

  const head = drawTiltedFace(c, odoHead, "20,12 46,12 45,30 42,27 38,24 32,23 26,24 21,27");
  const key = {
    k: "#3a2230", K: "#8d6478", w: "#ffffff", s: "#cbc4dc", p: iris[0], d: iris[1], i: iris[2], l: iris[3], L: iris[4], r: skin[1], q: skin[2], h: skin[4], o: odoHead.line,
    b: hair[2], B: hair[1], m: "#94505c", u: "#d3a6b2", n: "#3a3560", N: "#7d76a0",
  };
  // Brows that climb in the middle, lids half shut, the bags of a man who reads by candle.
  c.stamp(29, 22, [
    ".bbb......",
    "..bbbbb...",
    "......bbb.",
    "..........",
    "...KKKKK..",
    "..qqqqqqK.",
    "..kkkkkkk.",
    ".kwdpdwskk",
    "..wipiwr.k",
    "...lLlr...",
    "..KrrrrK..",
    "..uuuuuu..",
    "...KKKK...",
  ], key);
  c.stamp(21, 23, [
    "...bbb",
    ".bbb..",
    "......",
    "......",
    "..KKK.",
    ".qqqqK",
    "..kkkk",
    ".kdpdw",
    "..ipiw",
    "..lLr.",
    "..rrrK",
    "..uuu.",
    "...KK.",
  ], key);
  // A long drooping nose.
  c.stamp(22, 32, ["...hq.", "...hq.", "..hhq.", ".ohhqq", "ohhhqr", "ohhqqr", ".ooor."], key);
  c.line("30.6,37.4 32,39 32.6,41", skin[2], head);
  c.stamp(26, 41, ["mmmmmmm", ".qqqqq.", "..qq..."], key);
  // Ink, from a hand he keeps leaning on.
  c.stamp(36, 38, [".NNn.", "Nnnn.", ".nnN.", ".N..."], key);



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
