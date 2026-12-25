/** Maren, who keeps the pad in the Waking Hollow: warm and knowing, brown hair tied high in cyan, a chalk tunic. */
import { Canvas } from "../canvas.js";
import { locks } from "../hair.js";
import { ACCENTS, CLOTH, EYES, HAIRS, METAL, SKIN } from "../ramps.js";
import { tunic } from "../tunic.js";

const { chalk } = CLOTH, { brass } = METAL, cyan = ACCENTS.cyan;
const hair = HAIRS.brown, skin = SKIN.light, iris = EYES.teal;

export function maren(): Canvas {
  const c = new Canvas(72, 72);

  // The ponytail, tied high at the back and falling behind the shoulder.
  c.rim(locks(c, hair, [
    { through: "52,12 62,15 66,30 63,50", wide: 11, root: 0.5, tone: 1, seam: 0 },
    { through: "52,12 60,17 62,34 66,54", wide: 8, root: 0.5, tone: 2, seam: 0, shine: [0.25, 0.45] },
    { through: "52,12 58,20 59,34 58,47", wide: 8, root: 0.5, tone: 2, seam: 0, shine: [0.25, 0.45] },
    { through: "53,11 62,12 67,24 67,40", wide: 5, root: 0.6, tone: 3, seam: 1, shine: [0.3, 0.55] },
  ]), hair[0]);
  locks(c, hair, [{ through: "46,27 49,33 47,41", wide: 7, tone: 1, seam: 0 }]);

  tunic(c, chalk, cyan, 0.94);

  // Neck and the crossed collar.
  const neck = c.fill("31,36 44,30 45,42 47,50 38,56 30,52 32,43", skin[3]);
  c.fill("30,38 45,31 44,36 39,41 36,46 34,53 29,52", skin[2], neck);
  c.fill("30,40 37,40.6 33,45 32,51 29,51", skin[1], neck);
  c.line("45,34 45,42 47,49", skin[1], neck);
  c.line("38,51 41,49 44,49", skin[2], neck);
  const right = c.fill("32,59 38,55 44,50 48,43 52,45 51,52 45,58 36,63", chalk[4]);
  c.fill("34,61 42,58 50,51 52,46 52,53 45,59 36,64", chalk[2], right);
  c.edge(right, chalk[0]);
  c.line("32,58 38,54 44,49 48,43", cyan[3], right);
  const left = c.fill("28,46 31,50 34,57 34,62 29,59 25,52 26,48", chalk[3]);
  c.fill("25,51 29,55 32,61 28,59", chalk[2], left);
  c.edge(left, chalk[0]);
  c.line("28,46 31,50 34,57", cyan[3], left);
  // A pendant cut like the pad's stone.
  c.stamp(31, 58, [
    "..g..",
    ".gyg.",
    "gtTtg",
    "GtwtG",
    ".GtG.",
    "..G..",
  ], { g: brass[3], y: brass[5], G: brass[1], t: cyan[3], T: cyan[4], w: cyan[5] });

  // Face: soft, a little older than she looks.
  const face = c.fill("23,16 21.4,24 21.2,29 20.8,33 22.6,37 26,40.6 30,43 33.4,42.4 38.4,39 42.4,34 45,29 46,16", skin[3]);
  c.edge(face, skin[1]);
  c.fill("22,16 46,16 46,27 43,27 42,22 37,19 31,20 27,24 23,27 21,27", skin[2], face);
  c.fill("43,30 46,25 45,33 41,37", skin[2], face);

  const key = {
    k: "#2b1420", K: "#7c3b38", w: "#ffffff", s: "#b8d2d6", p: iris[0], d: iris[1], i: iris[2], l: iris[3], L: iris[4],
    r: skin[1], q: skin[2], b: hair[2], B: hair[1], m: "#a03f45", t: "#e2716c", c: "#f6b9a2",
  };
  c.stamp(31, 21, [
    "..bbBBb..",
    ".b.....b.",
    ".........",
    "..rrrrr..",
    "..kkkkkk.",
    ".kkkkkkkk",
    "KksddwdkK",
    "..wdpddk.",
    "..wipdir.",
    "..wilLir.",
    "...lLLq..",
    "...KrKr..",
    "..cccc...",
  ], key);
  c.stamp(21, 23, [
    ".bBb..",
    "b...b.",
    "......",
    ".rrr..",
    ".kkkk.",
    "kkkkkk",
    "rsdwdK",
    "rwdpd.",
    "rwilL.",
    "..LLq.",
    "..rKr.",
    "..cc..",
  ], key);
  c.stamp(24, 33, [".q", "q.", "rq"], key);
  c.stamp(26, 37, ["m.....m", ".mttmm.", "..tt...", "..qq..."], key);

  // The ear with its drop of teal.
  const ear = c.fill("44,26 47,24.5 48,27 47,31 44.5,33", skin[3]);
  c.edge(ear, skin[1]);
  c.stamp(45, 27, ["qq", ".r", "q."], key);
  c.stamp(45, 33, ["g", "T", "t"], { g: brass[3], T: cyan[4], t: cyan[2] });

  // Hair: a soft fringe with one long lock before the ear, the rest drawn up and back to the tie.
  const cap = c.fill("22,25 19.6,20 21,13 27,7.6 35,5.6 44,6.6 51,10 54,16 53,22 50,29 46.5,31 46,25 43,19 36,16 29,16 25,19", hair[2]);
  c.rim(locks(c, hair, [
    { through: "46,33 47,26 50,20 54,14", wide: 6, tone: 2, seam: 0, shine: [0.4, 0.65] },
    { through: "42,22 44,18 49,15 55,13", wide: 7, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "36,15 41,10 48,10 55,12", wide: 7, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "31,9 38,6 46,7 54,11", wide: 6, tone: 3, seam: 1, shine: [0.3, 0.55] },
    { through: "36,8 42,13 45,21 44,38", wide: 6.5, tone: 3, seam: 0, shine: [0.3, 0.5] },
    { through: "34,8 38,13 41,18 42,27", wide: 7.5, tone: 3, seam: 1, shine: [0.35, 0.65] },
    { through: "32,8 34,14 36,19 37,25", wide: 6.5, tone: 3, seam: 1, shine: [0.35, 0.65] },
    { through: "32,7 23,11 19,20 20,36", wide: 6.5, tone: 3, seam: 0, shine: [0.32, 0.55] },
    { through: "32,8 26,14 24,20 25,28", wide: 7, tone: 3, seam: 1, shine: [0.32, 0.6] },
    { through: "33,8 31,14 30,19 30,26", wide: 5.5, tone: 3, seam: 1, shine: [0.35, 0.65] },
  ], cap), hair[0]);
  // The cyan tie, its short ends loose.
  const ends = c.fill("55,14 60,19 60,25 57,22 54,17", cyan[2]);
  c.edge(ends, cyan[0]);
  const tie = c.fill("51,8 56,8 58,15 53,17", cyan[3]);
  c.fill("55,8 57,8 58,15 56,16", cyan[2], tie);
  c.edge(tie, cyan[0]);
  c.line("53,10 54,14", cyan[5], tie);
  return c;
}
