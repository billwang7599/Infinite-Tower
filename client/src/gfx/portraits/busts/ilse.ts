/**
 * Ilse, Nyra's weaver by the lake: pale and still, long black hair, half-closed violet eyes, a cat's
 * smile, a thread of silver on her brow, a violet mantle sewn with stars over ash.
 */
import { Canvas } from "../canvas.js";
import { locks } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { CLOTH, EYES, HAIRS, SKIN } from "../ramps.js";

const { ash } = CLOTH;
const shawl = CLOTH.plum;
const hair = HAIRS.black, silver = HAIRS.silver, skin = SKIN.porcelain, iris = EYES.violet;

/** The slightest of them: a slim cheek running to a small pointed chin. */
export const ilseHead: TiltedHead = {
  skin, line: "#a5485a",
  face: {
    top: 15,
    rows: `22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 21-42 21-42 21-42 22-42 22-42 22-42 22-41 22-41 22-40 23-39
      24-38 25-37 26-36 27-35 28-34 30-33`,
  },
  chinTo: 33,
  neck: "32,36 33,43 32.8,47 29,51 27.6,54 33,60 41,59 47,51 42.6,47 41.2,41 42,33 38,32",
  shade: "30,34 32,46 30,58 33,58 34,47.6 37.4,43.2 42.4,36.8 43,30",
};

export function ilse(): Canvas {
  const c = new Canvas(72, 72);

  // The hair behind, falling past the shoulders.
  locks(c, hair, [
    { through: "48,16 54,34 56,54 58,74", wide: 13, root: 0.9, tone: 1, seam: 0 },
    { through: "43.6,24 46.4,42 48,60", wide: 14, root: 0.9, tone: 1, seam: 0 },
    { through: "20,24 16,40 14,60", wide: 8, root: 0.9, tone: 1, seam: 0 },
  ]);

  // Dress and shoulders.
  const dress = c.fill("28,49 20,54 13,60 10,72! 62,72! 61,60 54,53 45,48", ash[2]);
  c.fill("30,56 40,58 44,72! 28,72!", ash[3], dress);
  c.line("34,58 34,65 32,72", ash[1], dress);
  c.line("40,60 41,66 40,72", ash[1], dress);
  c.edge(dress, ash[0]);

  // Neck and the bare collarbones above a wrapped neckline.
  const neck = drawTiltedNeck(c, ilseHead);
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

  // Face.
  drawTiltedFace(c, ilseHead, "20,12 48,12 46,30 42,30 39,24 35,20 31,18 27,21 24,25 20,29");

  const key = {
    k: "#1a1024", K: "#6b3a5a", w: "#ffffff", s: "#c9c4e6", p: iris[0], d: iris[1], i: iris[2], l: iris[3], L: iris[4],
    r: skin[1], q: skin[2], b: "#5f4c66", m: "#8f3c55", t: "#d8718a", c: "#f8c6c4",
  };
  // Eyes half closed, the lids tinted, long lashes at the corners.
  c.stamp(29, 21, [
    "..........",
    ".qbbbbbq..",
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
  c.stamp(21, 24, [
    ".bbq..",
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
  const cap = c.fill("20,28 17,20 18.6,13 24.6,8 32.6,6.4 41,6.8 47.6,10 52,18 53,34 48,38 44,30 42,23 37,19 31.4,16 26,19 23,24", hair[2]);
  c.fill("21,14 43,14 43.6,30! 40.6,23 36,19.4 31.4,17! 27.4,19.6 24,23 21,28!", hair[1]);
  c.rim(locks(c, hair, [
    { through: "42,9 51,20 55,40 55.6,64", wide: 9, tone: 2, seam: 0 },
    { through: "38,8 48.6,17 51.6,36 50.6,60", wide: 9, tone: 2, seam: 0, shine: [0.26, 0.36, 3] },
    { through: "35,8 44,14 47,34 45.6,55", wide: 8, tone: 2, seam: 0, shine: [0.3, 0.44, 4] },
    { through: "33,8 41,13 44,25 40.8,43", wide: 6.5, tone: 2, seam: 1, shine: [0.3, 0.42, 3] },
    { through: "32,9 38,13 42.6,22 42,37", wide: 6, tone: 2, seam: 0, shine: [0.36, 0.54, 4] },
    { through: "32,10 35.6,13 39,18 40.4,24", wide: 5, tone: 2, seam: 1 },
    { through: "31,8 20.6,13 17,27 18,51", wide: 7, tone: 2, seam: 0, shine: [0.24, 0.32, 3] },
    { through: "31,8 23.4,13 20.4,22 20.6,36", wide: 6.5, tone: 2, seam: 0, shine: [0.36, 0.52, 4] },
    { through: "31,10 27,13 24.4,18 23,27", wide: 5, tone: 2, seam: 1, shine: [0.4, 0.62, 3] },
  ], cap), hair[0]);
  // The crown, combed smooth above the thread, with a few strands running from the parting.
  const crown = c.fill("22,16 24,11 28,8.6 32,7.6 42,8 47,11 51,15 46,14 38,13 31,14 25,15", hair[2]);
  c.line("32,7 31,10 31,14", hair[0], crown);
  for (const strand of ["33,8 39,10 43,14", "35,7.6 44,10 49,15", "30,8 25,11 22,16"]) c.line(strand, hair[1], crown);
  // One band of light under the thread, in broken chips.
  c.stamp(17, 17, [
    "...........................a...b......",
    ".a...a....................ab..ab...a..",
    ".ab.ab....................b...abb..ab.",
    ".b..ab....................a...ab...a..",
    ".a..b.........................a.......",
    "....a..............................a..",
  ], { a: hair[3], b: hair[4] });
  // The thread of silver, following her head, and its bead.
  c.line("19,18 24,15 31,14 38,13 46,13 54,16", silver[0]);
  c.line("19,17 24,14 31,13 38,12 46,12 54,15", silver[4]);
  c.stamp(30, 12, [".s.", "sLs", "sVs", ".V."], { s: silver[5], L: shawl[5], V: shawl[3] });
  return c;
}
