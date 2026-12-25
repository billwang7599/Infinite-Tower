/**
 * Aldric, the city's herald: slim, fair and exact, in an oxblood tabard and cape,
 * a tall collar and shoulder plates, all of it edged in gold.
 */
import { Canvas } from "../canvas.js";
import { locks, softenSeams } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { CLOTH, EYES, HAIRS, METAL, SKIN } from "../ramps.js";

const { oxblood, oxbloodLit: cape } = CLOTH, { gold } = METAL;
const hair = HAIRS.blonde, skin = SKIN.porcelain, iris = EYES.blue;

/** A grown man's: the player's face under a higher brow, the jaw and the chin a little broader. */
export const heraldHead: TiltedHead = {
  skin, line: "#a5485a",
  face: {
    top: 16,
    rows: `22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 21-43 21-43 21-43 22-43 22-43 22-43 22-43 22-43 22-42 22-42
      22-41 23-40 24-39 25-38 26-37 28-35`,
  },
  chinTo: 35,
  neck: "32,36 33,43 32.6,48 32,57 40,57 47,47 44,41 44,33 38,32",
  shade: "30,34 32,46 31,58 34,58 34.6,48.4 39,44.4 44.4,38.6 45,30",
};

export function herald(): Canvas {
  const c = new Canvas(72, 72);

  // The hair behind, at the nape.
  locks(c, hair, [
    { through: "45,24 47.6,32 46.6,41", wide: 5.4, tone: 1, seam: 0 },
    { through: "43,28 45.4,36 45,43", wide: 5.5, tone: 1, seam: 0 },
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

  // Neck, in the dark of the tall collar.
  c.fill("28.6,46 33,43 36,52 34,58 30,57", oxblood[1]);
  drawTiltedNeck(c, heraldHead);

  // The tall collar: its inside at the back, then the two wings meeting at a clasp.
  const inside = c.fill("43,42 48,38 52,41 51,50 44,52", oxblood[1]);
  c.edge(inside, oxblood[0]);
  const wing = c.fill("32,57 37,53 43,48 48,39.6 52,41 53,49 48,55 38,60 32,60", oxblood[3]);
  c.fill("34,58 42,55 49,50 52,44 54,50 48,56 38,60", oxblood[2], wing);
  c.edge(wing, oxblood[0]);
  c.line("32,57 37,53 43,48 48,40", gold[4], wing);
  c.line("33,58 38,54 44,49 49,41", gold[2], wing);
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

  // Face.
  drawTiltedFace(c, heraldHead, "20,14 48,14 48,25 43,26 39,23 35,20 30,18 26,22 20,27");

  const key = {
    k: "#3c2230", K: "#7a4a3c", w: "#ffffff", s: "#c3cee6", p: iris[0], d: iris[1], i: iris[2], l: iris[4],
    r: skin[1], q: skin[2], m: "#8c3a46", t: "#d97f80", b: hair[1], B: "#5f4430",
  };
  c.stamp(29, 21, [
    ".........",
    ".bbbbbb..",
    ".BBBBBBBB",
    "...qqqqq.",
    "..kkkkkk.",
    ".kkkkkkkk",
    "Kksddwdkk",
    "..wdpdd.K",
    "..wipdi..",
    "..wiilir.",
    "...llll..",
    "...qrrq..",
  ], key);
  c.stamp(21, 24, [
    ".bbb..",
    "......",
    "......",
    ".qqqq.",
    ".kkkk.",
    "kkkkkk",
    ".sdwdk",
    ".wdpd.",
    ".wiil.",
    "..llq.",
    "..rrq.",
  ], key);
  // A straight nose: its side, its tip and the shade under it.
  c.stamp(24, 34, [".q..", "..q.", "..rq"], key);
  c.stamp(27, 38, ["mtttmm", "..qq.."], key);

  const ear = c.fill("43,27 46,25 47.6,27.6 46.4,32 43,34.6", skin[3]);
  c.edge(ear, skin[1]);
  for (const [x, y] of [[44, 28], [44, 29], [44, 30], [45, 31]] as const) c.dot(x, y, skin[2]);

  // Hair: parted high on the far side, his brow bare under it, combed over and back, close at the ear.
  const cap = c.fill("21,26! 19.4,20 20.2,14.8 25,10.2 32,7.6 40,7.6 46,10.4 49.6,15.6 51,22 50.6,28 49.4,33 47.6,31.6 47,26 43,21 40,17 21,17!", hair[2]);
  c.fill("21,14 44,14 45,26! 42,22! 40,22! 37,18! 34,19! 31,16! 27,17! 25,23! 22,24!", hair[1]);
  const combed = locks(c, hair, [
    { through: "44.6,15 48.2,23 47.4,36", wide: 5, tone: 2, seam: 1 },
    { through: "42.6,14 47,20 47,29", wide: 5, tone: 2, seam: 0 },
    { through: "29,12 38,10.8 45.6,15 48.2,25", wide: 5.5, tone: 3, seam: 1, shine: [0.6, 0.72], shade: "left" },
    { through: "41,14 44.2,22 41,36", wide: 4.6, tone: 3, seam: 0 },
    { through: "29,12.6 36.6,11.8 42.8,17.4 43,28", wide: 6.6, tone: 3, seam: 1, shine: [0.46, 0.66], shade: "left" },
    { through: "28,12.8 34,12.6 39.6,16.6 40,24", wide: 7, tone: 3, seam: 0, shine: [0.38, 0.52], shade: "left" },
    { through: "28,12.8 31,12.8 35,15.4 35.6,20", wide: 5.4, tone: 3, seam: 1, shine: [0.3, 0.6], shade: "left" },
    { through: "29,11.6 23,15 21.4,22 21,32", wide: 5, tone: 3, seam: 0, shine: [0.36, 0.48] },
    { through: "29,11.4 25,15.6 23.6,26", wide: 6, tone: 3, seam: 0, shine: [0.38, 0.62] },
  ], cap);
  softenSeams(c, hair, combed);
  c.rim(combed, hair[0]);
  return c;
}
