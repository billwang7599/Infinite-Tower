/**
 * Aldric, the city's herald: slim, fair and exact, in an oxblood tabard and cape,
 * a tall collar and shoulder plates, all of it edged in gold.
 */
import { Canvas } from "../canvas.js";
import { locks } from "../hair.js";
import { CLOTH, EYES, HAIRS, METAL, SKIN } from "../ramps.js";

const { oxblood, oxbloodLit: cape } = CLOTH, { gold } = METAL;
const hair = HAIRS.blonde, skin = SKIN.porcelain, iris = EYES.blue;

export function herald(): Canvas {
  const c = new Canvas(72, 72);

  // The hair behind, at the nape.
  locks(c, hair, [
    { through: "46,24 52,32 50,42", wide: 8, tone: 1, seam: 0 },
    { through: "44,28 47,36 45,45", wide: 6, tone: 1, seam: 0 },
  ]);

  // The cape, over both shoulders and behind the neck.
  const cloak = c.fill("28,49 18,53 9,58 5,65 3,72! 70,72! 68,62 60,54 48,48", cape[2]);
  c.fill("60,56 67,63 69,72! 62,72! 61,64", cape[3], cloak);
  c.fill("8,62 12,59 12,72! 6,72!", cape[3], cloak);
  c.line("65,64 66,72", cape[1], cloak);
  c.edge(cloak, cape[0]);

  // The tabard, with its bright panel and gold borders down the front.
  const coat = c.fill("26,50 18,56 15,64 15,72! 58,72! 59,62 54,54 46,50", oxblood[2]);
  c.fill("36,54 48,54 54,61 53,72! 38,72!", oxblood[3], coat);
  c.line("49,58 46,64 40,66", oxblood[2], coat);
  c.line("52,62 48,69 41,71", oxblood[1], coat);
  c.fill("15,60 19,56 19,72! 15,72!", oxblood[1], coat);
  c.edge(coat, oxblood[0]);
  c.fill("22,54 34,54 37,62 37,72! 21,72! 21,62", gold[2], coat);
  c.line("22,56 22,64 21,72", gold[4], coat);
  c.line("34,55 37,63 37,72", gold[3], coat);
  const panel = c.fill("24,54 32,54 35,63 35,72! 23,72! 23,63", cape[3], coat);
  c.fill("30,54 34,60 35,72! 32,72! 32,62", cape[2], panel);
  c.edge(panel, gold[0]);
  // The door of Highmere, stitched in gold.
  c.stamp(25, 62, [
    "..ggg..",
    ".gyyyG.",
    "gyoooyG",
    "gyoGoyG",
    "gyoGoyG",
    "gyoGoyG",
    "gyoGoyG",
    "gyoGoyG",
    "GGGGGGG",
  ], { g: gold[3], y: gold[4], G: gold[2], o: cape[1] });

  // Shoulder plates, gold round a wine field.
  const near = c.fill("47,54 54,51 62,53 67,59 68,66 61,68 53,66 48,61", gold[3]);
  c.fill("48,60 56,64 67,63 68,67 60,69 50,65", gold[2], near);
  c.fill("50,55 55,52 60,54 56,56", gold[4], near);
  c.edge(near, gold[0]);
  const field = c.fill("52,58 57,56 63,58 64,62 59,63 53,61", oxblood[3]);
  c.fill("53,58 57,57 60,58 55,59", oxblood[4], field);
  c.edge(field, gold[1]);
  c.stamp(56, 53, ["yy"], { y: gold[5] });
  const off = c.fill("21,53 14,53 8,58 7,64 13,65 19,61", gold[3]);
  c.fill("8,61 14,62 20,58 19,62 13,66 7,65", gold[2], off);
  c.line("12,56 16,55", gold[5], off);
  c.edge(off, gold[0]);

  // Neck.
  const neck = c.fill("32,38 45,31 46,42 47,52 32,52 33,45", skin[3]);
  c.fill("32,39 46,32 45,37 41,43 37,48 36,52 31,52", skin[2], neck);
  c.fill("32,42 38,43 34,48 33,52 31,52", skin[1], neck);

  // The tall collar: its inside at the back, then the two wings meeting at a clasp.
  const inside = c.fill("44,41 50,38 53,42 52,50 45,52", oxblood[1]);
  c.edge(inside, oxblood[0]);
  const wing = c.fill("32,56 38,52 45,47 51,40 54,41 54,49 49,55 38,60 32,60", oxblood[3]);
  c.fill("34,58 42,55 50,50 54,45 54,50 48,56 38,60", oxblood[2], wing);
  c.edge(wing, oxblood[0]);
  c.line("32,56 38,52 45,47 51,40", gold[4], wing);
  c.line("33,57 39,53 46,48 52,41", gold[2], wing);
  const flap = c.fill("30,46 32,50 32,59 28,57 25,51 27,46", oxblood[3]);
  c.fill("25,51 28,52 30,58 27,57", oxblood[2], flap);
  c.edge(flap, oxblood[0]);
  c.line("30,46 32,50 32,57", gold[4], flap);
  c.stamp(29, 55, [
    ".ggg.",
    "gyygG",
    "gyrRG",
    "ggRRG",
    ".GGG.",
  ], { g: gold[3], y: gold[5], G: gold[1], r: gold[4], R: gold[2] });

  // Face: long and narrow, the chin clean.
  const face = c.fill("24,14 22,22 22,28 22.5,30 22,33 23.4,37.5 26.4,41.6 30.4,44.6 34,44.2 38.6,40.6 42.5,35.5 45,30 46,14", skin[3]);
  c.edge(face, skin[1]);
  c.fill("22,14 46,14 46,27 44,29 43,23 39,25 35,23 31,24 27,21 22,26", skin[2], face);
  c.fill("43,30 46,24 45,34 39,41 35,44 40,37", skin[2], face);

  const key = {
    k: "#3c2230", K: "#7a4a3c", w: "#ffffff", s: "#c3cee6", p: iris[0], d: iris[1], i: iris[2], l: iris[4],
    r: skin[1], q: skin[2], m: "#8c3a46", t: "#d97f80", b: hair[1],
  };
  c.stamp(30, 22, [
    "....bbbb.",
    ".bbbb..bb",
    ".........",
    "...qqqqq.",
    "..kkkkkk.",
    ".kkkkkkkk",
    "Kksddwdkk",
    "..wdpdd.K",
    "..wipdi..",
    "..wwllir.",
    "...qrrq..",
  ], key);
  c.stamp(22, 23, [
    ".bbbb.",
    "b.....",
    "......",
    ".qqqq.",
    ".kkkk.",
    "kkkkkk",
    ".sdwdk",
    ".wdpd.",
    ".wilq.",
    "..rrq.",
  ], key);
  // A straight nose: only its tip and the shade under it.
  c.stamp(24, 33, ["..q", ".q.", "rrq"], key);
  c.stamp(27, 38, [".....m", "mttmm.", ".qqq.."], key);

  const ear = c.fill("44,26 47,24.5 49,27 48,31 45,35 43,34", skin[3]);
  c.edge(ear, skin[1]);
  c.stamp(45, 27, ["qq.", ".rq", ".q.", "q.."], key);

  // Hair: parted high on the far side, swept over the brow and back, close at the ear.
  const cap = c.fill("22,23 20,17 23,11 30,8 39,7 48,10 54,16 55.5,24 53,32 49,30 48,24 45,24 42,20 37,17 30,16 26,18", hair[3]);
  c.rim(locks(c, hair, [
    { through: "50,17 55,25 52,37", wide: 7, tone: 2, seam: 0, shine: [0.2, 0.5] },
    { through: "47,18 50,25 48,34", wide: 5, tone: 2, seam: 0 },
    { through: "44,17 47,23 45,32", wide: 4.5, tone: 3, seam: 0, shine: [0.3, 0.5] },
    { through: "29,12 40,8 51,14 57,27", wide: 8, tone: 3, seam: 1, shine: [0.35, 0.62], shade: "left" },
    { through: "28,13 38,10 47,16 51,27", wide: 8, tone: 3, seam: 1, shine: [0.35, 0.62], shade: "left" },
    { through: "28,14 37,12 44,18 46,27", wide: 7, tone: 3, seam: 1, shine: [0.35, 0.62], shade: "left" },
    { through: "28,14 35,14 40,19 41,25", wide: 7, tone: 3, seam: 1, shine: [0.35, 0.65], shade: "left" },
    { through: "28,14 32,16 34,20 34,25", wide: 5.5, tone: 3, seam: 1, shine: [0.35, 0.65], shade: "left" },
    { through: "30,12 23,13 19,20 20,32", wide: 6, tone: 3, seam: 1, shine: [0.3, 0.55] },
    { through: "31,13 25,16 25,26", wide: 5.5, tone: 3, seam: 1, shine: [0.35, 0.65] },
  ], cap), hair[0]);
  c.line("30,12 33,10 38,9", hair[1]);
  return c;
}
