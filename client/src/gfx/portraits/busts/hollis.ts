/** Hollis, who keeps the campfire: a big quiet hunter, long loose white hair, a broad full beard and a wolf's ruff. */
import { EYES, PEOPLE_RAMPS } from "../../people/ramps.js";
import { Canvas } from "../canvas.js";
import { locks } from "../hair.js";

const { hoar: hair, umber: skin, fern, fur, bark, gilt, hide } = PEOPLE_RAMPS;
const iris = EYES.amber;

export function hollis(): Canvas {
  const c = new Canvas(72, 72);

  // The long hair behind, down past the shoulder.
  locks(c, hair, [
    { through: "51,18 58,32 57,48", wide: 12, root: 0.8, tone: 1, seam: 0 },
    { through: "46,24 52,40 54,56", wide: 12, root: 0.8, tone: 1, seam: 0 },
    { through: "21,24 17,36 18,50", wide: 8, tone: 1, seam: 0 },
  ]);

  // The green cloak over both big shoulders, open down the front on a leather coat.
  const coat = c.fill("24,52 46,52 52,72! 18,72!", hide[3]);
  c.fill("30,56 38,58 40,72! 30,72!", hide[4], coat);
  c.fill("22,60 27,60 26,72! 18,72!", hide[2], coat);
  c.line("29,56 29,72", hide[1], coat);
  for (const y of [63, 69]) c.stamp(27, y, ["hhhhh", "ddddd"], { h: bark[4], d: bark[1] });
  const cloak = c.fill("24,50 14,53 6,59 2,66 1,72! 24,72! 23,64 27,56", fern[2]);
  c.fill("14,55 8,60 5,67 5,72! 12,72! 13,64 18,57", fern[3], cloak);
  c.line("20,60 17,66 17,72", fern[1], cloak);
  c.line("8,62 9,67 8,72", fern[4], cloak);
  c.edge(cloak, fern[0]);
  const near = c.fill("44,50 56,50 65,55 70,63 71,72! 42,72! 43,62", fern[3]);
  c.fill("42,58 47,60 50,72! 42,72!", fern[1], near);
  c.fill("52,62 55,66 56,72! 50,72! 49,66", fern[2], near);
  c.fill("66,58 72,66 71,72! 65,72! 66,65", fern[2], near);
  c.fill("57,57 62,59 63,66 60,63", fern[4], near);
  c.line("57,64 60,68 60,72", fern[1], near);
  c.edge(near, fern[0]);

  // The wolf's ruff: tufts laid from the back round to the clasp.
  const ruff = c.fill("22,46 18,51 20,58 26,62 32,63 40,63 50,61 58,57 61,51 57,45 48,42 30,46", fur[2]);
  c.edge(ruff, fur[0]);
  const tufts: [string, number, number][] = [
    ["56,45 61,50 63,57", 7, 2], ["51,45 57,52 58,60", 8, 3], ["47,47 52,54 52,63", 8, 2], ["43,49 46,56 46,65", 8, 3],
    ["23,46 18,50 15,56", 7, 2], ["25,49 21,54 19,61", 7, 3], ["29,51 26,57 26,64", 7, 2], ["39,51 40,57 39,66", 8, 3],
    ["33,52 32,58 33,66", 8, 4],
  ];
  c.rim(locks(c, fur, tufts.map(([through, wide, tone]) => ({ through, wide, tone, seam: 1, root: 0.9, shine: [0.3, 0.6] as const })), ruff), fur[0]);
  c.stamp(32, 62, [".ggg.", "gyygG", "gygGG", ".GGG."], { g: gilt[3], y: gilt[5], G: gilt[1] });

  // Face: broad, the cheekbones wide, the eyes creased with smiling.
  const face = c.fill("22,13 19.6,20 19.6,27 20.6,30 19.6,33 21,39 25,45 32,47 40,43 45,36 48,30 49,13", skin[3]);
  c.edge(face, skin[1]);
  c.fill("22,13 48,13 49,28 45,30 43,22 37,17 28,16 22,20", skin[2], face);
  c.fill("28,20 35,20 34,22 28,22", skin[4], face);
  c.fill("38,33 42,32 42,35 38,36", skin[4], face);
  c.line("24,18.5 30,18 36,19", skin[2], face);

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
  // A broad nose.
  c.stamp(20, 32, ["....q..", "...hq..", "..hHhq.", "..hhhhr", ".rqqhrr", "..rrr.."], key);

  // The beard: broad and round, in rolling curls, joined to the hair at the cheek.
  const beard = c.fill("49,30 48,40 46,48 41,55 34,58 27,56 22,50 20,43 20.6,38 25,39 32,38 38,38 43,34 46,28", hair[3]);
  c.fill("50,30 48,44 43,54 34,59 27,57 34,54 41,48 45,38 46,30", hair[2], beard);
  c.edge(beard, hair[0]);
  c.rim(locks(c, hair, [
    { through: "46,31 48,40 43,48", wide: 6, tone: 2, seam: 1 },
    { through: "43,36 45,44 39,52", wide: 6.5, tone: 2, seam: 1, shine: [0.3, 0.55] },
    { through: "23,40 20,45 25,51", wide: 5.5, tone: 3, seam: 1 },
    { through: "39,40 41,47 36,55", wide: 6.5, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "27,42 24,48 28,56", wide: 6, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "34,42 36,49 31,57", wide: 6.5, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "30,43 28,48 31,53", wide: 4.5, tone: 4, seam: 2, strands: false },
  ], beard), hair[0]);
  // The moustache spreads over a small smile.
  c.stamp(25, 41, ["m....m", ".mmmm."], { m: "#5b2622" });
  locks(c, hair, [
    { through: "26,38 22,39 20,43", wide: 4, tone: 4, seam: 1, strands: false },
    { through: "26,38 32,37.5 36,40 40,40", wide: 4.4, tone: 4, seam: 1, strands: false, shade: "right" },
  ]);
  c.line("27,37 31,37 34,38", hair[5]);

  // Hair: parted in the middle and falling loose on both sides, over the ear.
  const cap = c.fill("20,24 19,17 23,10 31,6 40,5 49,8 55,14 58,24 57,34 53,38 49,32 47,24 43,17 36,13 29,13 24,17", hair[3]);
  c.rim(locks(c, hair, [
    { through: "50,12 59,24 60,46", wide: 9, tone: 2, seam: 0, shine: [0.22, 0.42] },
    { through: "44,9 55,20 55,50", wide: 9, tone: 2, seam: 0, shine: [0.22, 0.42] },
    { through: "38,8 50,16 52,34 50,54", wide: 9, tone: 3, seam: 0, shine: [0.22, 0.42] },
    { through: "33,9 44,13 48,25 47,42", wide: 7, tone: 3, seam: 1, shine: [0.25, 0.45] },
    { through: "32,9 39,12 44,18 46,30", wide: 5, tone: 4, seam: 1, shine: [0.35, 0.6] },
    { through: "31,8 21,14 17,28 17,46", wide: 7.5, tone: 3, seam: 1, shine: [0.25, 0.45] },
    { through: "31,9 25,12 21,18 20,30", wide: 4.5, tone: 4, seam: 1, shine: [0.35, 0.6] },
  ], cap), hair[0]);
  // A thin braid at the temple, bound in red.
  const braid = c.fill("48,29 52,29 52,46 49,46", hair[4]);
  c.edge(braid, hair[1], "left");
  c.edge(braid, hair[1], "right");
  for (let y = 31; y < 46; y += 3) c.stamp(49, y, ["ab.", ".ab"], { a: hair[5], b: hair[1] });
  c.stamp(48, 45, ["rRRr", "oRRr", ".ab.", ".a.b"], { r: "#662013", R: "#dc6c25", o: "#f79d4a", a: hair[4], b: hair[1] });
  return c;
}
