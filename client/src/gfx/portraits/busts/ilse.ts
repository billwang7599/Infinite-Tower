/**
 * Ilse, Nyra's weaver by the lake: pale and still, long black hair, half-closed violet eyes, a cat's
 * smile, a thread of silver on her brow, an ash mantle sewn with violet stars.
 */
import { Canvas } from "../canvas.js";
import { locks } from "../hair.js";
import { ACCENTS, CLOTH, EYES, HAIRS, SKIN } from "../ramps.js";

const { ash } = CLOTH, violet = ACCENTS.violet;
const hair = HAIRS.black, silver = HAIRS.silver, skin = SKIN.porcelain, iris = EYES.violet;

export function ilse(): Canvas {
  const c = new Canvas(72, 72);

  // The hair behind, falling past the shoulders.
  locks(c, hair, [
    { through: "50,16 58,34 60,54 63,74", wide: 13, root: 0.9, tone: 1, seam: 0 },
    { through: "46,24 50,42 51,60", wide: 14, root: 0.9, tone: 1, seam: 0 },
    { through: "20,24 16,40 14,60", wide: 8, root: 0.9, tone: 1, seam: 0 },
  ]);

  // The robe's front, deep violet, with woven knots down it.
  const front = c.fill("26,52 42,52 48,72! 20,72!", violet[1]);
  c.fill("34,54 40,56 42,72! 34,72!", violet[2], front);
  for (const y of [61, 65, 69]) c.stamp(31, y, [".v.", "vwv", ".v."], { v: violet[3], w: violet[5] });

  // The ash mantle, wrapped: the far side, then the near side crossing over, its hem sewn with stars.
  const far = c.fill("28,49 19,52 11,57 6,64 4,72! 26,72! 31,66 32,58", ash[2]);
  c.fill("20,54 13,59 9,66 8,72! 15,72! 16,65 23,58", ash[3], far);
  c.line("24,55 20,62 19,71", ash[1], far);
  c.line("28,56 25,63 24,71", ash[1], far);
  c.edge(far, ash[0]);
  const near = c.fill("46,48 55,51 64,57 69,65 70,72! 32,72! 36,66 42,60 45,54", ash[3]);
  c.fill("32,72! 37,66 44,60 48,55 51,59 46,66 43,72!", ash[2], near);
  c.fill("52,54 58,57 62,62 55,60", ash[4], near);
  c.line("50,56 49,62 43,68 41,72", ash[1], near);
  c.line("55,60 54,66 50,72", ash[1], near);
  c.line("62,61 64,67 62,72", ash[1], near);
  c.line("58,63 58,68 56,72", ash[2], near);
  c.edge(near, ash[0]);
  c.line("45,52 43,58 38,64 33,71", violet[4], near);
  c.line("47,53 45,59 40,65 35,72", violet[2], near);
  c.line("30,52 30,58 29,66 25,72", violet[3], far);
  for (const [x, y] of [[48, 58], [44, 63], [40, 68]] as const) c.stamp(x, y, [".v.", "vwv", ".v."], { v: violet[4], w: violet[5] });
  for (const [x, y] of [[60, 60], [56, 66], [63, 69], [12, 65], [21, 58], [16, 70]] as const) c.dot(x, y, violet[5]);

  // Neck.
  const neck = c.fill("32,36 43,31 44,42 47,50 41,56 33,56 28,51 32,45", skin[3]);
  c.fill("30,38 44,32 43,36 38,41 35,46 33,52 28,51", skin[2], neck);
  c.fill("31,40 37,40 33.5,45 32,50 29,50", skin[1], neck);
  c.line("44,34 44,42 47,49", skin[1], neck);

  // A high soft collar, folded over once, with a violet band.
  const collar = c.fill("29,47 32,50 37,50 42,47 46,43 50,46 51,53 46,58 38,61 30,60 26,55 26,50", ash[3]);
  c.fill("27,54 32,57 39,57 46,53 50,48 51,54 46,59 38,62 30,61", ash[2], collar);
  c.fill("38,51 43,48 46,45 48,47 43,51 38,53", ash[4], collar);
  c.edge(collar, ash[0]);
  c.line("27,53 32,56 38,56.6 45,53 50,48", violet[1], collar);
  c.line("27,52 32,55 38,55.6 45,52 50,47", violet[3], collar);
  c.line("38,55.6 45,52 48,49", violet[4], collar);

  // Face: a soft oval, a small pointed chin.
  const face = c.fill("23,16 21.6,24 21.4,29 21.2,33 23,37 26.4,40.6 30,43 32.6,42.4 38,38.6 42,33.6 44.6,28 45,16", skin[3]);
  c.edge(face, skin[1]);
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
  c.stamp(24, 34, [".q", "rq"], key);
  // A cat's small curled smile.
  c.stamp(25, 38, ["m.....m", ".mmtmm.", "...t...", "..qq..."], key);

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
  c.stamp(30, 12, [".s.", "sLs", "sVs", ".V."], { s: silver[5], L: violet[5], V: violet[3] });
  return c;
}
