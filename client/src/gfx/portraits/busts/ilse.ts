/**
 * Ilse, Nyra's weaver by the lake: pale and still, long black hair, half-closed violet eyes, a cat's
 * smile, a thread of silver on her brow, a violet mantle sewn with stars over ash.
 */
import { Canvas } from "../canvas.js";
import { locks } from "../hair.js";
import { drawFace, drawNeck, type Jaw } from "../head.js";
import { CLOTH, EYES, HAIRS, SKIN } from "../ramps.js";

const { ash } = CLOTH;
const shawl = CLOTH.plum;
const hair = HAIRS.black, silver = HAIRS.silver, skin = SKIN.porcelain, iris = EYES.violet;

const jaw: Jaw = {
  skin, line: "#a5485a",
  face: "23,16 21.6,24 21.2,30 21.2,34 22.8,37.6 26.4,41.2 29.4,43.7 32.4,43.7 34.4,41.8 38.6,37.6 42.4,33 44.6,28 45,16",
  neck: "31.4,37 32.4,42 32.2,46 29,50 27.6,53 33,60 41,59 49,51 43.6,47 42,42 42,33 38,32",
};

export function ilse(): Canvas {
  const c = new Canvas(72, 72);

  // The hair behind, falling past the shoulders.
  locks(c, hair, [
    { through: "50,16 58,34 60,54 63,74", wide: 13, root: 0.9, tone: 1, seam: 0 },
    { through: "46,24 50,42 51,60", wide: 14, root: 0.9, tone: 1, seam: 0 },
    { through: "20,24 16,40 14,60", wide: 8, root: 0.9, tone: 1, seam: 0 },
  ]);

  // Dress and shoulders.
  const dress = c.fill("28,49 20,54 13,60 10,72! 62,72! 61,60 54,53 45,48", ash[2]);
  c.fill("30,56 40,58 44,72! 28,72!", ash[3], dress);
  c.line("34,58 34,65 32,72", ash[1], dress);
  c.line("40,60 41,66 40,72", ash[1], dress);
  c.edge(dress, ash[0]);

  // Neck and the bare collarbones above a wrapped neckline.
  const neck = drawNeck(c, jaw);
  c.line("36,54 40,51.6 45,51", skin[2], neck);
  c.line("33,55 30,52", skin[1], neck);

  // The violet shawl: the far side, then the near side crossing over it.
  const far = c.fill("28,49 19,52 11,57 6,64 4,72! 27,72! 34,66 33,59", shawl[2]);
  c.fill("20,54 13,59 9,66 8,72! 14,72! 16,65 22,59", shawl[3], far);
  c.line("25,54 21,61 20,71", shawl[1], far);
  c.line("29,56 26,63 25,71", shawl[1], far);
  c.edge(far, shawl[0]);
  c.line("29,50 33,58 34,64", silver[3], far);
  const near = c.fill("45,48 55,51 64,57 69,65 70,72! 26,72! 31,65 40,59 44,53", shawl[3]);
  c.fill("26,72! 32,66 42,60 47,54 50,58 44,66 40,72!", shawl[2], near);
  c.fill("52,54 58,57 61,62 55,60", shawl[4], near);
  c.line("49,55 47,62 40,68 37,72", shawl[1], near);
  c.line("55,60 53,66 48,72", shawl[1], near);
  c.line("62,61 63,67 61,72", shawl[1], near);
  c.edge(near, shawl[0]);
  c.line("46,48 44,54 40,60 31,66 27,71", silver[4], near);
  // Stars sewn over it, and a hem of woven knots.
  for (const [x, y] of [[57, 60], [62, 66], [54, 67], [12, 63], [18, 58], [15, 69]] as const) c.dot(x, y, shawl[5]);
  for (const [x, y] of [[42, 60], [37, 64], [32, 68]] as const) c.stamp(x, y, [".s.", "sws", ".s."], { s: silver[2], w: silver[5] });

  // Face: a soft oval, a small pointed chin.
  const face = drawFace(c, jaw);
  c.fill("22,16 46,16 45,30 42,30 41,23 36,18 30,18 25,22 22,28", skin[2], face);

  const key = {
    k: "#1a1024", K: "#6b3a5a", w: "#ffffff", s: "#c9c4e6", p: iris[0], d: iris[1], i: iris[2], l: iris[3], L: iris[4],
    r: skin[1], q: skin[2], b: hair[3], m: "#8f3c55", t: "#d8718a", c: "#f8c6c4",
  };
  // Eyes half closed, the lids tinted, long lashes at the corners.
  c.stamp(30, 21, [
    "..........",
    "..........",
    "..........",
    "...qrrrr..",
    "..rKKKKKr.",
    "..kkkkkkk.",
    "kkkkkkkkkk",
    ".ksddwdikk",
    "..wdpddir.",
    "..wwlLlr..",
    "...rKKr...",
    "..cccc....",
  ], key);
  c.stamp(21, 23, [
    "......",
    "......",
    "......",
    ".rrr..",
    "rKKKK.",
    "kkkkkk",
    "kkkkkkk",
    ".sdwdk",
    ".wdpi.",
    ".wlLr.",
    "..KKr.",
    "..cc..",
  ], key);
  c.stamp(25, 34, ["q.", ".r"], key);
  // A cat's small curled smile.
  c.stamp(27, 37, ["m....m", ".mtmm.", "..q..."], key);

  // Hair: a fringe opening over the far eye, long smooth curtains, one falling before the shoulder.
  const cap = c.fill("22,26 19,20 20,12 26,6.6 34,4.6 43,6 50,11 55,20 56,34 50,38 46,30 44,23 39,17 33,15 28,17 24,21", hair[2]);
  c.rim(locks(c, hair, [
    { through: "44,8 56,20 60,40 60,64", wide: 9, tone: 2, seam: 0, shine: [0.2, 0.38, 4] },
    { through: "39,7 52,16 56,36 55,62", wide: 9, tone: 2, seam: 0, shine: [0.2, 0.38, 4] },
    { through: "35,7 47,14 51,34 49,60", wide: 9, tone: 2, seam: 0, shine: [0.2, 0.38, 4] },
    { through: "33,7 42,12 46,24 45,50", wide: 6.5, tone: 2, seam: 0, shine: [0.22, 0.4, 4] },
    { through: "32,7 40,11 43,17 43,27", wide: 6.5, tone: 2, seam: 0, shine: [0.38, 0.66, 4] },
    { through: "32,7 37,12 38,17 38,24", wide: 6, tone: 2, seam: 0, shine: [0.4, 0.7, 4] },
    { through: "32,7 23,12 18,26 17,54", wide: 7.5, tone: 2, seam: 0, shine: [0.2, 0.34] },
    { through: "32,7 26,11 21,19 21,35", wide: 6, tone: 2, seam: 0, shine: [0.32, 0.52, 4] },
    { through: "32,7 28,12 25,18 25,25", wide: 5.5, tone: 2, seam: 0, shine: [0.4, 0.7, 4] },
    { through: "33,7 33,13 31,18 32,23", wide: 5.5, tone: 2, seam: 0, shine: [0.4, 0.7, 4] },
  ], cap), hair[0]);
  // The thread of silver, following her head, and its bead.
  c.line("19,18 24,15 31,14 38,13 46,13 54,16", silver[0]);
  c.line("19,17 24,14 31,13 38,12 46,12 54,15", silver[4]);
  c.stamp(30, 12, [".s.", "sLs", "sVs", ".V."], { s: silver[5], L: shawl[5], V: shawl[3] });
  return c;
}
