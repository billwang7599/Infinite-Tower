/**
 * Maren, who keeps the pad in the Waking Hollow: warm and knowing, brown hair tied high in cyan,
 * a chalk robe under a mantle hemmed in cyan.
 */
import { Canvas } from "../canvas.js";
import { locks } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { ACCENTS, CLOTH, EYES, HAIRS, METAL, SKIN } from "../ramps.js";

const { chalk } = CLOTH, { brass } = METAL, cyan = ACCENTS.cyan;
const hair = HAIRS.brown, skin = SKIN.light, iris = EYES.teal;

/** Softer than the player's and a pixel narrower: a full cheek and a small rounded chin. */
export const marenHead: TiltedHead = {
  skin, line: "#a83f45",
  face: {
    top: 18,
    rows: `22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 21-42 21-42 21-42 21-42 22-42 22-42 22-42 22-41 22-40 23-39
      24-38 25-37 26-36 27-35 29-33`,
  },
  chinTo: 33,
  neck: "32,36 33,43 32.6,48 31,54 34,58 41,57 47,50 42.6,46 41.4,40 42,33 38,32",
  shade: "30,34 32,46 30,58 33.4,58 34,46.6 37.6,42.4 42.4,36.6 43,30",
};

export function maren(): Canvas {
  const c = new Canvas(72, 72);

  // The ponytail, tied high at the back and falling behind the shoulder.
  c.rim(locks(c, hair, [
    { through: "52,12 62,15 66,30 63,50", wide: 11, root: 0.5, tone: 1, seam: 0 },
    { through: "52,12 60,17 62,34 66,54", wide: 8, root: 0.5, tone: 2, seam: 0, shine: [0.25, 0.45] },
    { through: "52,12 58,20 59,34 58,47", wide: 8, root: 0.5, tone: 2, seam: 0, shine: [0.25, 0.45] },
    { through: "53,11 62,12 67,24 67,40", wide: 5, root: 0.6, tone: 3, seam: 1, shine: [0.3, 0.55] },
  ]), hair[0]);
  locks(c, hair, [{ through: "45,27 48,33 45,41", wide: 7.5, tone: 1, seam: 0 }]);

  // The hood, lowered behind her neck.
  const hood = c.fill("41,42 51,37 60,41 64,49 60,57 46,58", chalk[2]);
  c.fill("46,43 53,40 59,45 59,52 50,54", chalk[1], hood);
  c.edge(hood, chalk[0]);

  // The robe: far shoulder, near shoulder, and the mantle laid over them with its teal hem.
  const body = c.fill("26,48 18,53 11,59 7,66 5,72! 67,72! 65,61 58,54 46,48", chalk[3]);
  c.fill("16,60 20,62 20,72! 5,72! 8,66", chalk[2], body);
  c.fill("48,62 56,64 58,72! 45,72!", chalk[2], body);
  c.line("17,63 14,68 14,72", chalk[1], body);
  c.line("55,65 58,68 59,72", chalk[1], body);
  c.line("49,64 47,72", chalk[1], body);
  c.edge(body, chalk[0]);
  const sash = c.fill("27,60 34,60 36,72! 26,72!", cyan[2]);
  c.fill("32,60 34,60 36,72! 33,72!", cyan[1], sash);
  c.edge(sash, cyan[0]);
  c.line("29,62 28,72", cyan[4], sash);
  const mantle = c.fill("29,49 21,51 14,55 11,60 18,64 27,65 32,63 42,66 54,66 65,62 63,56 56,51 47,47", chalk[4]);
  c.fill("11,58 18,60 28,61 32,58 42,62 54,62 65,58 65,64 54,68 42,68 32,64 18,66 11,62", chalk[3], mantle);
  c.line("24,52 21,57 21,61", chalk[2], mantle);
  c.line("19,54 16,59", chalk[2], mantle);
  c.line("44,54 47,59 47,63", chalk[2], mantle);
  c.line("52,52 56,57 57,63", chalk[2], mantle);
  c.line("49,51 52,56 52,59", chalk[1], mantle);
  c.line("11,58 18,62 27,63 32,61 42,64 54,64 65,60", cyan[1], mantle);
  c.line("11,59 18,63 27,64 32,62 42,65 54,65 65,61", cyan[3], mantle);
  c.line("13,60 18,62.6 24,63.4", cyan[4], mantle);
  c.edge(mantle, chalk[0]);

  // Neck and the crossed collar.
  c.fill("41,43 47,41 50,45 48,54 41,54", chalk[1]);
  const neck = drawTiltedNeck(c, marenHead);
  c.line("37,53 40,51 44,51", skin[2], neck);
  const right = c.fill("32,59 37,55 42.4,50 45,43 49,43 50,52 45,58 36,63", chalk[4]);
  c.fill("34,61 42,58 48.4,51 49.4,45 52,53 45,59 36,64", chalk[2], right);
  c.edge(right, chalk[0]);
  c.line("32,58 37,54 42.4,49 45,43", cyan[3], right);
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

  // Face.
  drawTiltedFace(c, marenHead, "20,14 48,14 48,25 41,25 37,22 31,23 27,25 20,28");

  const key = {
    k: "#2b1420", K: "#7c3b38", w: "#ffffff", s: "#b8d2d6", p: iris[0], d: iris[1], i: iris[2], l: iris[3], L: iris[4],
    r: skin[1], q: skin[2], b: hair[2], B: hair[1], m: "#a03f45", t: "#e2716c", c: "#f6b9a2",
  };
  c.stamp(30, 21, [
    ".........",
    "..BBBBB..",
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
  c.stamp(21, 24, [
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
  c.stamp(25, 34, ["q.", "q.", ".r"], key);
  c.stamp(27, 37, [".....m", "mtttm.", "..qq.."], key);

  // Hair: drawn up and back to the tie, clear of the ear.
  const cap = c.fill("20,26 17.6,20 19,13 25,8 33,6.3 42,6.3 49,9 54,13 53,20 49.6,26 47.4,28 44,25 42,20 20,20", hair[2]);
  c.fill("21,14 43,14 44,26! 42,21! 40,22! 37,18! 34,23! 31,20! 29,24! 26,21! 24,25! 21,22!", hair[1]);
  const back = locks(c, hair, [
    { through: "46,29 47.4,24 50,18 54,13", wide: 5, tone: 2, seam: 1 },
    { through: "42,22 44,18 49,14.6 55,13", wide: 7, tone: 2, seam: 1, shine: [0.35, 0.55, 3] },
    { through: "36,14 41,10.6 48,10 55,12", wide: 8, tone: 3, seam: 1 },
  ], cap);

  // The ear, with its drop of teal.
  const ear = c.fill("43,26 46,25 47.4,27.4 46.4,31 43.6,33", skin[3]);
  c.edge(ear, skin[1]);
  c.stamp(44, 28, ["q.", "q.", ".q"], key);
  c.stamp(45, 33, ["g", "T", "t"], { g: brass[3], T: cyan[4], t: cyan[2] });

  // A soft fringe, and one long lock before the ear.
  c.rim(locks(c, hair, [
    { through: "36,8 42,13 44,21 40.8,38", wide: 6.5, tone: 3, seam: 0, shine: [0.3, 0.46] },
    { through: "34,8 39.6,13 41,23.6", wide: 7.5, tone: 3, seam: 1, shine: [0.44, 0.7] },
    { through: "31,8 21,12 18,21 19.6,37", wide: 6.5, tone: 3, seam: 0, shine: [0.34, 0.46] },
    { through: "31,8 24,14 22.6,27", wide: 7, tone: 3, seam: 1, shine: [0.42, 0.6] },
    { through: "33,8 36.4,15 35,24", wide: 7.5, tone: 3, seam: 0, shine: [0.44, 0.72] },
    { through: "32,8 27.6,15 28.6,28.6", wide: 7.5, tone: 3, seam: 0, shine: [0.4, 0.64] },
    { through: "33,9 32,17 31.6,24", wide: 4.5, tone: 3, seam: 1 },
  ], back), hair[0]);
  // The brightest of the light on it, in broken chips.
  c.stamp(20, 13, ["....a..........", "..a.a......a...", ".aa.ab....aa...", ".a..a......ab..", "...........a..."], { a: hair[4], b: hair[5] });
  // The cyan tie, its short ends loose.
  const ends = c.fill("55,14 60,19 60,25 57,22 54,17", cyan[2]);
  c.edge(ends, cyan[0]);
  const tie = c.fill("51,8 56,8 58,15 53,17", cyan[3]);
  c.fill("55,8 57,8 58,15 56,16", cyan[2], tie);
  c.edge(tie, cyan[0]);
  c.line("53,10 54,14", cyan[5], tie);
  return c;
}
