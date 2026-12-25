/**
 * Ottilie, priest of Aurel: dark and warm, full-cheeked, long fair hair in heavy waves, a rising sun of gold above her
 * brow and another on the breast of her chalk-white robe.
 */
import { Canvas } from "../canvas.js";
import { locksOnSkull } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { CLOTH, EYES, HAIRS, METAL, SKIN } from "../ramps.js";

const { chalk } = CLOTH, { gold } = METAL;
const hair = HAIRS.blonde, skin = SKIN.dark, iris = EYES.gold;

/** Round-cheeked, widest beside the mouth, on a soft small chin. */
export const ottilieHead: TiltedHead = {
  skin, line: "#4a1f17",
  face: {
    top: 16,
    rows: `23-43 23-43 23-43 23-43 23-43 23-43 23-43 23-43 23-43 23-43 22-43 22-43 22-43 21-43 21-43 21-43 20-43 20-43 20-43 20-43 20-42 21-42
      21-41 22-40 23-39 24-38 25-37 26-36 28-34`,
  },
  chinTo: 34,
  neck: "32,38 33,45 32,50 30,58 45,58 46,50 43.6,45 43,38 38,34",
  shade: "30,36 32,47 30,58 34,58 35,49 39,45 43,38.6 44,32",
};

export function ottilie(): Canvas {
  const c = new Canvas(72, 72);

  // Hair behind the neck.
  c.fill("22,20 45,20 48,34 49,50 46,58 42,50 42,34 24,34 21,44 19,50 18,34", hair[1]);

  // The robe, soft and full, with a broad gold stole.
  const robe = c.fill("28,50 18,54 10,59 6,66 5,72! 68,72! 67,64 61,57 53,52 46,49", chalk[3]);
  c.fill("16,57 11,62 9,72! 16,72! 18,64", chalk[4], robe);
  c.fill("54,55 61,59 64,66 58,64", chalk[4], robe);
  c.fill("18,62 22,58 23,72! 17,72!", chalk[2], robe);
  c.fill("47,58 53,64 55,72! 47,72!", chalk[2], robe);
  c.line("57,66 59,72", chalk[2], robe);
  c.line("52,58 54,63 54,68", chalk[1], robe);
  c.edge(robe, chalk[0]);

  const neck = drawTiltedNeck(c, ottilieHead);
  c.line("34,56 38,53.6 44,53", skin[2], neck);
  // A folded cowl at the throat.
  const cowl = c.fill("28,49 30,54 34,59 39,58 44,54 47,49 52,51 51,58 45,63 36,65 28,62 24,55", chalk[4]);
  c.fill("26,57 31,62 37,63 45,60 51,54 51,59 45,64 36,66 28,63", chalk[2], cowl);
  c.line("28,53 31,59 35,61.6 42,59.6 48,54", chalk[2], cowl);
  c.edge(cowl, chalk[0]);
  c.line("28,50 30.4,55 34,60 39,58.6 44,54.6 47,50", gold[3], cowl);

  const stole = c.fill("24,58! 30,62! 30,72! 21,72!", gold[2]);
  c.fill("24,58! 27,60! 26,72! 21,72!", gold[3], stole);
  c.edge(stole, gold[0]);
  const nearStole = c.fill("43,63! 51,57! 54,64! 54,72! 43,72!", gold[2]);
  c.fill("43,63! 49,59! 50,72! 43,72!", gold[3], nearStole);
  c.edge(nearStole, gold[0]);
  c.line("45,64 45.6,71", gold[4], nearStole);
  // The sun on her breast.
  c.stamp(31, 61, [
    ".....g.....",
    "..g..y..g..",
    "...ggygg...",
    "...gyyyg...",
    ".ggyywyygg.",
    "gyyywwyyyyG",
    ".gGyyyyyGG.",
    "...GyyyG...",
    "...GGyGG...",
    "..G..G..G..",
    ".....G.....",
  ], { g: gold[2], y: gold[4], w: gold[5], G: gold[1] });

  drawTiltedFace(c, ottilieHead, "20,14 48,14 46,28 42,27 39,22 35,19 31,18 27,20 24,24 20,28");
  const key = {
    k: "#200c0c", w: "#fbeeda", s: "#c6a998", p: iris[0], d: iris[1], i: iris[2], l: iris[3], L: iris[4],
    r: skin[1], q: skin[2], h: skin[4], H: skin[5], b: hair[0], m: "#4a1719", t: "#a4504a", T: "#c4756a",
  };
  c.stamp(29, 22, [
    "...bbbb...",
    ".bbbbbbbb.",
    "..........",
    "...rrrrr..",
    "..kkkkkkk.",
    ".kkkkkkkkk",
    ".kwddpwdkk",
    "..wdpddwk.",
    "..wilLir..",
    "...LLlr...",
    "....rr....",
  ], key);
  c.stamp(21, 24, [
    "..bbbb",
    ".bb...",
    "......",
    "..rrr.",
    ".kkkk.",
    ".kkkkk",
    ".wdpwk",
    ".wdpd.",
    ".wlLr.",
    "..rr..",
  ], key);
  // Light on the forehead and high on the cheek; a broad, soft nose.
  c.stamp(29, 20, [".hhhh.", "hhhh.."], key);
  c.stamp(34, 34, [".hhhh.", "hhHhh.", ".hhh.."], key);
  c.stamp(23, 32, [
    "..hq.",
    "..hq.",
    ".hHhq",
    "rhhhr",
    ".rqr.",
  ], key);
  // Full lips, just parted in a smile.
  c.stamp(26, 38, [
    "........m",
    ".ttmttmm.",
    "mmmmmmm..",
    ".tTTtt...",
    "..qqq....",
  ], key);

  // The lengths: one heavy wave each side, over the robe.
  const far = c.fill("25,13 20.4,17 18.8,26 20,36 18.6,45 15,52 13.6,59 14,66! 18.6,60 21.4,51 23,43 22.6,34 22,25 27,17", hair[3]);
  c.fill("22.6,24 24,34 22.4,45 19,56 17,64 21.6,59 24,46", hair[2], far);
  c.line("20.6,34 20,43 17,52 16.4,58", hair[2], far);
  c.stamp(16, 49, ["..aa", ".aa.", "aa..", "a..."], { a: hair[4] });
  c.edge(far, hair[0]);
  const near = c.fill("42,12 49,15 52,21 52.4,30 50.8,37 53,44 57,51 58.4,59 56,66 51,71! 51,67! 47,69.6! 49.4,64 48.8,58 46.6,50 43.6,43 43.4,34 44,26 41,18", hair[3]);
  c.fill("50,18 49,28 47.6,37 50.6,46 54,53 54.6,61 51,71 57,67 60,58 58,49 52,38 54,28", hair[2], near);
  c.fill("52,30 51,37 54.6,46 57,53 56.4,60 53,68 60,62 60,50 54,40 54,30", hair[1], near);
  c.line("46.6,26 45.6,36 47.4,44 51,52 51.6,60 49.4,66", hair[2], near);
  c.line("49,28 48.6,37 51,45 54,53", hair[1], near);
  c.line("44.6,42 47.4,48 49.4,55 49,61", hair[1], near);
  c.stamp(46, 44, ["a...", "ab..", ".ab.", ".abb", "..ab", "..ab", "...a"], { a: hair[4], b: hair[5] });
  c.stamp(51, 47, ["a..", "aa.", ".a.", ".aa", "..a"], { a: hair[3] });
  c.edge(near, hair[0]);

  const bare = c.pixels.slice();
  const cap = c.fill("21,27 19.4,20 21,14 26,9.6 34,7.6 42,8.6 48,13 51,19 51,30 47,33 44,30 42,24 37,19.6 32,16.4 27,19 24,23", hair[2]);
  locksOnSkull(c, hair, { cap, bare, brow: "31.6,16.6 36,19 40.6,23.6 43,29 23,29 25,22.6 28,18.8", partings: ["31.4,8 31,11 31.4,15"], clumps: [
    { through: "43,10.6 49.4,18 50.4,38", wide: 6.4, root: 0.7, tone: 2, seam: 1, shine: [0.24, 0.42, 3] },
    { through: "38,9 46.4,17 47.6,37", wide: 7.4, root: 0.7, tone: 3, seam: 1, shine: [0.26, 0.5, 4] },
    { through: "34,9 41.6,14 45,25 44.4,40", wide: 6, tone: 3, seam: 1, shine: [0.28, 0.48, 4] },
    { through: "32,9.6 38,13.6 42,22 42.8,33", wide: 4.6, tone: 3, seam: 1 },
    { through: "30.6,9 22,14.6 20,24 20.6,38", wide: 6, root: 0.7, tone: 3, seam: 0, shine: [0.3, 0.5, 4] },
    { through: "31,10 25,14 22.4,21 21.6,31", wide: 4.6, tone: 3, seam: 1, shine: [0.3, 0.5] },
  ] });
  // The sun, rising over a thin gold band.
  c.line("18.6,18.6 24,15.4 31,14.2 38,14 46,15.6 52,19.6", gold[1]);
  c.line("18.6,17.6 24,14.4 31,13.2 38,13 46,14.6 52,18.6", gold[4]);
  c.stamp(26, 6, [
    ".....g.....",
    "..g..y..g..",
    "..yg.y.gy..",
    "g..yyyyy..g",
    ".yyywwyyyG.",
    "..ywwyyyG..",
    ".gyyyyyyGG.",
  ], { g: gold[3], y: gold[4], w: gold[5], G: gold[2] });
  return c;
}
