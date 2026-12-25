/**
 * Bette, who sells food in the market: fifty, broad and rosy, an apple-cheeked laugh over a soft double chin, red curls
 * springing out from under a baker's cap of white linen, floury sleeves and an orange apron.
 */
import { Canvas } from "../canvas.js";
import { locks } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { ACCENTS, CLOTH, EYES, PLAYER_HAIRS, SKIN } from "../ramps.js";

const { chalk, linen } = CLOTH, { orange } = ACCENTS;
const hair = PLAYER_HAIRS.red, skin = SKIN.tan, iris = EYES.amber;

/** As wide as it is long, fullest at the cheeks, on a small round chin. */
export const betteHead: TiltedHead = {
  skin, line: "#8a3f30",
  face: {
    top: 17,
    rows: `22-46 22-46 22-46 22-46 22-46 22-46 22-46 21-46 21-46 21-46 21-46 20-46 20-46 19-46 19-46 19-46 19-46 19-46 19-46 19-46 19-45 19-45
      20-44 20-44 21-43 22-42 23-41 24-40 25-39 26-38 28-36`,
  },
  chinTo: 36,
  neck: "29,40 30,48 27,58 48,58 53,51 48,44 47,36 38,34",
  shade: "28,38 30,48 28,58 32,58 34,53 40,50 46,45 49,38 48,32",
};

export function bette(): Canvas {
  const c = new Canvas(72, 72);

  // Curls behind.
  c.rim(locks(c, hair, [
    { through: "46,24 53,30 51,41", wide: 10, root: 0.9, tone: 1, seam: 0 },
    { through: "23,24 18.6,30 19,38", wide: 7, root: 0.9, tone: 1, seam: 0 },
  ]), hair[0]);

  // Round shoulders, full linen sleeves gathered at the top.
  const far = c.fill("27,51 16,52 8,56 3,63 2,72! 24,72! 26,60", chalk[3]);
  c.fill("14,55 8,59 5,66 5,72! 10,72! 11,64 18,57", chalk[4], far);
  c.fill("20,58 24,58 24,72! 17,72! 17,65", chalk[2], far);
  c.line("14,62 12,72", chalk[2], far);
  c.edge(far, chalk[0]);
  const chest = c.fill("27,51 21,56 19,63 19,72! 57,72! 58,62 55,54 48,51", chalk[3]);
  c.fill("48,60 58,56 58,72! 46,72!", chalk[2], chest);
  c.edge(chest, chalk[0]);
  // The apron's bib, scalloped, with its two broad straps.
  const bib = c.fill("23,62! 47,62! 50,72! 21,72!", orange[3]);
  c.fill("23,62! 26,62! 25,72! 21,72!", orange[1], bib);
  c.fill("41,62! 47,62! 50,72! 44,72!", orange[2], bib);
  c.fill("29,65 36,64.6 37,68 30,69", orange[4], bib);
  c.edge(bib, orange[0]);
  c.line("24,63.4 46,63.4", orange[4], bib);
  const farStrap = c.fill("22,53! 26,52! 28,63! 23.6,63!", orange[2]);
  c.edge(farStrap, orange[0]);
  const near = c.fill("49,52 59,52 67,56 71,64 72,72! 51,72! 49,62", chalk[4]);
  c.fill("49,58 54,63 56,72! 51,72!", chalk[1], near);
  c.fill("54,62 58,66 60,72! 55,72!", chalk[2], near);
  c.fill("60,60 64,64 65,72! 61,72!", chalk[3], near);
  c.line("57,53 56,57 57,61", chalk[2], near);
  c.line("62,55 62,58", chalk[2], near);
  c.line("70,65 67,68 66,72", chalk[2], near);
  c.edge(near, chalk[0]);
  const strap = c.fill("49,51! 54.6,52! 48.6,64! 43,64!", orange[3]);
  c.edge(strap, orange[0]);
  c.line("50.6,53 46,62", orange[4], strap);

  // A short soft neck, and a second chin.
  const neck = drawTiltedNeck(c, betteHead);
  c.line("29,50 35,51.6 41,49.6 45.6,45", skin[1], neck);
  c.line("30,51.6 35,53 41,51 45,47", skin[4], neck);
  const collar = c.fill("27,51 31,55.6 37,57 44,55 50,49 54,51 53,57 46,61 37,62.6 29,60.6 24,56", chalk[4]);
  c.fill("25,57 31,60 38,61 46,59 53,54 53,57 46,61 37,62.6 29,61", chalk[2], collar);
  c.edge(collar, chalk[0]);
  for (const [x, y] of [[30, 58], [35, 59], [41, 59], [47, 56]] as const) c.line(`${x},${y - 2.6} ${x},${y}`, chalk[1], collar);

  const face = drawTiltedFace(c, betteHead, "18,16 48,16 48,27 45,26 42,22 34,20.6 26,21.4 20,26");
  const blush = "#e39a7c", key = {
    k: "#33191a", w: "#fffaf2", s: "#d9c6ba", p: iris[0], d: iris[1], i: iris[3], l: iris[4], L: iris[5],
    r: skin[1], q: skin[2], h: skin[4], H: skin[5], b: hair[3], m: "#7e2c2c", t: "#c1625a", c: blush, C: "#eeb094",
  };
  // Apple cheeks, pushed up by the laugh.
  c.stamp(35, 33, ["..cccc..", ".ccCCcc.", "ccCHCccc", "cccCcccc", ".cccccc.", "..ccc..."], key);
  c.stamp(20, 34, [".cc", "cCc", "ccc", ".cc"], key);
  c.stamp(30, 21, [
    "...bbbb...",
    ".bbbbbbbb.",
    "bb......bb",
    "..........",
    "...rrrrr..",
    "..kkkkkkk.",
    ".kkddddkkk",
    ".kwdpwdwk.",
    "..wdppdw.r",
    "..silLsrr.",
    "...rrrr...",
    "...qqqq...",
  ], key);
  c.stamp(20, 23, [
    "..bbbb.",
    ".bbbbbb",
    ".b....b",
    ".......",
    "..rrrr.",
    ".kkkkk.",
    ".kdddkk",
    ".wpwdw.",
    ".wdpdw.",
    ".silLs.",
    "..rlrr.",
    "...qq..",
  ], key);
  // A button of a nose, pink at the end.
  c.stamp(23, 32, ["...q.", "..hq.", ".cHcr", "ccCcr", ".rqr."], key);
  // The laugh, wide open.
  c.stamp(24, 38, [
    "r.........r",
    "mmmmmmmmmmm",
    ".mwwwwwwwm.",
    ".mwwwwwwm..",
    "..mttttm...",
    "...mmmm....",
    "....qq.....",
  ], key);
  c.line("31,36 34.6,37.4 36,40", skin[2], face);

  // The bob, all short curls, out from under the cap.
  c.rim(locks(c, hair, [
    { through: "47,20 53.6,25 52,33", wide: 7, root: 0.8, tone: 2, seam: 0, shine: [0.3, 0.6] },
    { through: "49,28 54,34 50,41", wide: 7, root: 0.7, tone: 2, seam: 0, shine: [0.3, 0.6] },
    { through: "46,19 48.6,26 46,34", wide: 6, root: 0.8, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "45.4,30 49.6,35 46,42", wide: 6, root: 0.7, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "23,20 18.4,24 19.6,31", wide: 5.4, root: 0.8, tone: 3, seam: 0, shine: [0.3, 0.6] },
    { through: "19.6,29 17,33 19.6,38", wide: 4.6, root: 0.7, tone: 3, seam: 0, shine: [0.3, 0.6] },
    { through: "42,18 45,22 42.6,27", wide: 4.6, root: 0.8, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "36,17.6 38.6,20 36,23.4", wide: 5, root: 0.8, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "28,18 25,20.6 26,24", wide: 5, root: 0.8, tone: 3, seam: 1, shine: [0.3, 0.6] },
  ]), hair[0]);
  // The cap: a soft pouch of linen gathered into a band.
  const cap = c.fill("20,19 18.6,13 22,8.4 28,5.4 36,4.4 44,5.6 50.6,9.6 54,15.6 53,22 50,23 45,19.4 37,17.4 28,17.4 22,20.6", linen[4]);
  c.fill("43,5 52,9 56,17 53,24 47,20 49,14", linen[2], cap);
  c.fill("38,5 46,9 48,15 47,20 42,18 43,12", linen[3], cap);
  c.fill("27,7.4 33,6 35,8 29,11 25,13", linen[5], cap);
  for (const p of ["30,16 29,12 31,9", "36,16 37,11 36,8", "42,17 44,13 42.6,9", "47,18 50,15 49,12", "25,17 23,13.6 25,11"]) c.line(p, linen[2], cap);
  c.edge(cap, linen[0]);
  const band = c.fill("20,20.6 21,17.4 28,14.6 37,14.4 46,16.4 53.6,20 52.6,24 45,20.4 37,18.4 28,18.4 22,21.6", linen[4]);
  c.fill("43,16 53.6,20 52.6,24 44,20.4", linen[3], band);
  c.edge(band, linen[1]);
  return c;
}
