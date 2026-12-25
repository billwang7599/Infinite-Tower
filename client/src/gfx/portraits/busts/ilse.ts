/** Ilse, Nyra's weaver by the lake: pale and still, long black hair, half-closed violet eyes, a cat's smile, in ash. */
import { Canvas } from "../canvas.js";
import { locks } from "../hair.js";
import { ACCENTS, CLOTH, EYES, HAIRS, SKIN } from "../ramps.js";
import { tunic } from "../tunic.js";

const { ash } = CLOTH, violet = ACCENTS.violet;
const hair = HAIRS.black, skin = SKIN.porcelain, iris = EYES.violet;

export function ilse(): Canvas {
  const c = new Canvas(72, 72);

  // The hair behind, falling past the shoulders.
  locks(c, hair, [
    { through: "50,16 58,34 60,54 63,74", wide: 13, root: 0.9, tone: 1, seam: 0 },
    { through: "46,24 50,42 51,60", wide: 14, root: 0.9, tone: 1, seam: 0 },
    { through: "20,24 16,40 14,60", wide: 8, root: 0.9, tone: 1, seam: 0 },
  ]);

  const { chest } = tunic(c, ash, violet, 0.92);
  // Woven knots in violet thread, down from the collar.
  c.fill("29,57 36,57 38,64 37,72! 28,72! 28,64", ash[1], chest);
  c.line("28,57 27,64 27,72", violet[3], chest);
  c.line("37,57 39,64 38,72", violet[3], chest);
  for (const y of [59, 63, 67, 71]) c.stamp(31, y, [".v.", "vwv", ".v."], { v: violet[3], w: violet[5] });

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
    "...bbbbb..",
    ".bb.....b.",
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
    ".bbb..",
    "b...b.",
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
    { through: "44,8 56,20 60,40 60,64", wide: 9, tone: 2, seam: 0, shine: [0.2, 0.36] },
    { through: "39,7 52,16 56,36 55,62", wide: 9, tone: 2, seam: 0, shine: [0.2, 0.36] },
    { through: "35,7 47,14 51,34 49,60", wide: 9, tone: 2, seam: 0, shine: [0.2, 0.36] },
    { through: "33,7 42,12 46,24 45,50", wide: 6.5, tone: 2, seam: 0, shine: [0.22, 0.38] },
    { through: "32,7 40,11 43,17 43,27", wide: 6.5, tone: 2, seam: 0, shine: [0.38, 0.66] },
    { through: "32,7 37,12 38,17 38,24", wide: 6, tone: 2, seam: 0, shine: [0.4, 0.7] },
    { through: "32,7 23,12 18,26 17,54", wide: 7.5, tone: 2, seam: 0, shine: [0.2, 0.34] },
    { through: "32,7 26,11 21,19 21,35", wide: 6, tone: 2, seam: 0, shine: [0.32, 0.52] },
    { through: "32,7 28,12 25,18 25,25", wide: 5.5, tone: 2, seam: 0, shine: [0.4, 0.7] },
    { through: "33,7 33,13 31,18 32,23", wide: 5.5, tone: 2, seam: 0, shine: [0.4, 0.7] },
  ], cap), hair[0]);
  return c;
}
