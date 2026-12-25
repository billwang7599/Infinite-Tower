/**
 * Hollis, who keeps the campfire: a big quiet man, brown and broad, his silver hair long and loose, a moss cloak
 * and a wolf's ruff over leather.
 */
import { Canvas } from "../canvas.js";
import { locks } from "../hair.js";
import { ACCENTS, CLOTH, EYES, HAIRS, METAL, SKIN } from "../ramps.js";

const { moss, linen, leather, fur } = CLOTH, { brass } = METAL, orange = ACCENTS.orange;
const hair = HAIRS.silver, skin = SKIN.brown, iris = EYES.amber;

export function hollis(): Canvas {
  const c = new Canvas(72, 72);

  // The long hair behind, down past the shoulder.
  locks(c, hair, [
    { through: "51,18 58,32 59,52", wide: 12, root: 0.8, tone: 1, seam: 0 },
    { through: "46,24 52,40 54,58", wide: 12, root: 0.8, tone: 1, seam: 0 },
    { through: "21,24 16,36 16,54", wide: 8, tone: 1, seam: 0 },
  ]);

  // The green cloak over both big shoulders, open down the front on a leather coat.
  const coat = c.fill("24,52 46,52 52,72! 18,72!", leather[3]);
  c.fill("30,56 38,58 40,72! 30,72!", leather[4], coat);
  c.fill("22,60 27,60 26,72! 18,72!", leather[2], coat);
  c.line("29,56 29,72", leather[1], coat);
  for (const y of [63, 69]) c.stamp(27, y, ["hhhhh", "ddddd"], { h: orange[3], d: orange[1] });
  const cloak = c.fill("24,50 14,53 6,59 2,66 1,72! 24,72! 23,64 27,56", moss[2]);
  c.fill("14,55 8,60 5,67 5,72! 12,72! 13,64 18,57", moss[3], cloak);
  c.line("20,60 17,66 17,72", moss[1], cloak);
  c.line("8,62 9,67 8,72", moss[4], cloak);
  c.edge(cloak, moss[0]);
  const near = c.fill("44,50 56,50 65,55 70,63 71,72! 42,72! 43,62", moss[3]);
  c.fill("42,58 47,60 50,72! 42,72!", moss[1], near);
  c.fill("52,62 55,66 56,72! 50,72! 49,66", moss[2], near);
  c.fill("66,58 72,66 71,72! 65,72! 66,65", moss[2], near);
  c.fill("57,57 62,59 63,66 60,63", moss[4], near);
  c.line("57,64 60,68 60,72", moss[1], near);
  c.edge(near, moss[0]);

  // A thick neck, and the shirt under the coat's laced front.
  const neck = c.fill("30,38 49,32 50,44 53,52 42,60 31,60 26,52 29,46", skin[3]);
  c.fill("28,42 49,35 48,40 41,46 37,52 35,58 26,54", skin[2], neck);
  c.fill("29,45 39,46.6 35,50 32,56 27,53", skin[1], neck);
  c.line("50,37 50,45 53,52", skin[1], neck);
  const shirt = c.fill("25,53 31,57 38,57 46,53 46,60 38,64 30,64 25,60", linen[3]);
  c.fill("25,55 31,59 34,64 28,64", linen[2], shirt);
  c.edge(shirt, linen[0]);

  // The wolf's ruff: tufts laid from the back round to the clasp.
  const ruff = c.fill("25,48 19,51 20,58 26,63 32,64 40,64 50,62 59,57 62,50 57,45 51,44 50,50 43,56 36,59 30,57 27,53", fur[2]);
  c.edge(ruff, fur[0]);
  const tufts: [string, number, number][] = [
    ["56,45 61,50 63,57", 7, 2], ["51,45 57,52 58,60", 8, 3], ["50,50 52,55 52,64", 8, 2], ["45,54 47,59 46,66", 8, 3],
    ["23,46 18,50 15,56", 7, 2], ["25,51 21,55 19,62", 6, 3], ["28,55 26,59 25,65", 6, 2], ["40,57 41,61 40,67", 8, 3],
    ["33,58 32,62 33,68", 7, 4],
  ];
  c.rim(locks(c, fur, tufts.map(([through, wide, tone]) => ({ through, wide, tone, seam: 1, root: 0.9, shine: [0.3, 0.6] as const })), ruff), fur[0]);
  c.stamp(32, 62, [".ggg.", "gyygG", "gygGG", ".GGG."], { g: brass[3], y: brass[5], G: brass[1] });

  // Face: broad and square, the cheekbones wide, a heavy jaw.
  const face = c.fill("21.6,13 19.6,20 19.6,27 20.6,30 19.6,33 20.2,39 22.8,44.4 28,48 35.4,47.6 41.4,43 45.6,36.6 48,30 49,13", skin[3]);
  c.edge(face, skin[1]);
  c.fill("22,13 48,13 49,28 45,30 43,23 38,19 30,18 25,20 21,25", skin[2], face);
  c.fill("45,31 49,25 48,34 42,43 35.6,47.6 41,40", skin[2], face);
  c.fill("37,34 41.6,33 41,36 36,37.4", skin[4], face);

  const key = {
    k: "#2a1214", w: "#fdf0dc", s: "#c5ab9a", p: iris[0], d: iris[2], l: iris[4], r: skin[1], q: skin[2], h: skin[4], H: skin[5],
    B: hair[4], b: hair[3], g: hair[2],
  };
  // Heavy lids over warm eyes, a fold beneath and creases at the corner.
  c.stamp(30, 23, [
    "...BBBBb..",
    ".BBBBBBBbb",
    ".bbbg.gggb",
    "...qqqqq..",
    "..rrrrrrr.",
    ".kkkkkkkkk",
    "..swdpwk.r",
    "..wwdldkr.",
    "...rkkr.rr",
    "....qqqq..",
  ], key);
  c.stamp(19, 24, [
    "..BBBb.",
    ".BBBBBb",
    ".bbgg..",
    "..qqqq.",
    ".rrrrr.",
    ".kkkkkk",
    "..wdwd.",
    "..wdlk.",
    "..rkkr.",
    "...qq..",
  ], key);
  // A broad nose, a quiet mouth with a deep corner, the chin's own shade.
  c.stamp(21, 32, ["...h..", "..hh..", "..hHh.", ".rhhqr", "..rrr."], key);
  c.stamp(25, 40, ["......r", "mmmmmm.", ".hhhq..", "..qqq.."], { ...key, m: "#5b2622" });
  c.stamp(28, 45, ["qqq"], key);

  // Hair: opening off the brow and falling loose on both sides, over the ear.
  const cap = c.fill("20,24 19,17 23,10 31,6 40,5 49,8 55,14 58,24 57,34 53,38 49,32 47,24 43,17 36,13 29,13 24,17", hair[3]);
  c.rim(locks(c, hair, [
    { through: "50,12 59,24 61,54", wide: 9, tone: 2, seam: 0, shine: [0.2, 0.38] },
    { through: "44,9 55,20 57,60", wide: 9, tone: 2, seam: 0, shine: [0.2, 0.38] },
    { through: "38,8 50,16 53,36 53,64", wide: 9, tone: 3, seam: 0, shine: [0.2, 0.36] },
    { through: "33,9 44,13 48,25 47,42", wide: 7, tone: 3, seam: 1, shine: [0.25, 0.45] },
    { through: "32,9 40,12 44,18 45,28", wide: 6.5, tone: 3, seam: 1, shine: [0.35, 0.6] },
    { through: "31,8 21,14 17,28 15,56", wide: 7.5, tone: 3, seam: 1, shine: [0.2, 0.36] },
    { through: "32,9 38,12 40,17 40,25", wide: 7, tone: 3, seam: 1, shine: [0.4, 0.7] },
    { through: "31,9 25,12 21,18 20,32", wide: 5, tone: 4, seam: 1, shine: [0.35, 0.6] },
    { through: "31,9 27,13 25,18 26,25", wide: 6, tone: 3, seam: 1, shine: [0.4, 0.7] },
    { through: "32,9 33,13 33,17 32,22", wide: 5, tone: 3, seam: 1, shine: [0.4, 0.75] },
  ], cap), hair[0]);
  // A thin braid at the temple, bound in red.
  const braid = c.fill("48,29 52,29 52,46 49,46", hair[4]);
  c.edge(braid, hair[1], "left");
  c.edge(braid, hair[1], "right");
  for (let y = 31; y < 46; y += 3) c.stamp(49, y, ["ab.", ".ab"], { a: hair[5], b: hair[1] });
  c.stamp(48, 45, ["rRRr", "oRRr", ".ab.", ".a.b"], { r: orange[1], R: orange[3], o: orange[4], a: hair[4], b: hair[1] });
  return c;
}
