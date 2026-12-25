/** Fennick Cooper, the money changer: old, thin and exact, gold spectacles down a long nose, a high collar in oxblood. */
import { Canvas } from "../canvas.js";
import { trimToDome } from "../folk-a.js";
import { locks, softenSeams } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { CLOTH, ELDER, EYES, METAL, SKIN } from "../ramps.js";

const { oxblood, oxbloodLit, chalk } = CLOTH, { gold } = METAL;
const hair = ELDER.hoar, skin = SKIN.porcelain, iris = EYES.gold;

/** Narrow and long, the cheek fallen in, the chin pushed forward. */
export const fennickHead: TiltedHead = {
  skin, line: "#954754",
  face: {
    top: 8,
    rows: `31-41 29-41 27-41 26-41 25-41 24-41 24-41 23-41 23-41 23-41 23-41 23-41 23-41 23-41 23-41 23-41 23-41 23-41 23-41 22-41 22-41 22-41 23-41 23-41
      24-41 24-41 24-41 25-40 25-40 25-39 25-38 24-38 24-37 24-36 25-35 25-34 26-33 27-31`,
  },
  chinTo: 31,
  neck: "31.6,37 33,44 33,60 40,60 42,51 40.6,44 40.6,34 37,32",
  shade: "28,36 32,47 32,60 34.6,60 35,49 38,44 41.4,38 42,30",
};

export function fennick(): Canvas {
  const c = new Canvas(72, 72);

  // Narrow, stooped shoulders in a rich coat.
  const coat = c.fill("28,53 19,57 14,62 12,72! 60,72! 59,63 54,57 46,52", oxblood[3]);
  c.fill("14,63 19,59 20,72! 12,72!", oxblood[2], coat);
  c.fill("47,60 52,62 53,72! 46,72!", oxblood[1], coat);
  c.fill("54,59 58,63 58,70 55,66", oxblood[4], coat);
  c.line("56,66 55,72", oxblood[1], coat);
  c.edge(coat, oxblood[0]);
  const vest = c.fill("27,60 34,66 43,60 45,72! 25,72!", gold[2]);
  c.fill("27,60 31,64 31,72! 25,72!", gold[1], vest);
  for (const [x, y] of [[38, 65], [41, 67], [38, 69], [42, 71], [28, 66], [28, 70]] as const) c.dot(x, y, gold[4], vest);
  c.line("34,65 34,72", gold[0], vest);
  c.edge(vest, gold[0]);

  drawTiltedNeck(c, fennickHead);
  c.line("37,47 37.6,53", skin[2]);
  c.line("40,48 39.4,54", skin[1]);
  // The stock, wound high round his throat.
  const back = c.fill("40,46 45,42 49,46 49,55 42,57", oxblood[1]);
  c.edge(back, oxblood[0]);
  const stock = c.fill("31,49 35,52 41,48 43,51 43,59 39,63 41,70 34,71 30,69 31,63 29,58", chalk[4]);
  c.fill("36,58 43,55 43,59 39,63 41,70 37,71 36,64", chalk[2], stock);
  c.line("33,63 33,69", chalk[2], stock);
  c.line("31,53 35,56 42,52", chalk[2], stock);
  c.edge(stock, chalk[0]);
  c.stamp(32, 59, [".gg.", "gyyG", "gyGG", ".GG."], { g: gold[3], y: gold[5], G: gold[1] });
  // The collar's tall wings, piped in gold.
  const right = c.fill("40,66 43,58 45,51 46,42 51,43 53,52 50,60 45,68", oxblood[3]);
  c.fill("43,65 49,58 51,48 53,52 50,60 45,68", oxblood[2], right);
  c.edge(right, oxblood[0]);
  c.line("40,66 43,58 45,51 46,42.6", gold[4], right);
  const left = c.fill("28,47 28,55 30,63 29,68 23,61 22,52 25,48", oxbloodLit[2]);
  c.fill("22,55 26,60 29,66 26,65", oxblood[2], left);
  c.edge(left, oxblood[0]);
  c.line("28,47.6 28,55 30,63 29.4,67", gold[3], left);
  // The chain of office, one coin of each kind.
  for (const [x, y] of [[20, 60], [21, 62], [22, 64], [23, 66], [24, 68], [50, 62], [49, 64], [48, 66], [47, 68]] as const) c.dot(x, y, y % 4 ? gold[4] : gold[2]);
  for (const [x, y, metal] of [[23, 69, ["#7a3a1e", "#c26e3a", "#f0ae78"]], [44, 69, [gold[1], gold[3], gold[5]]]] as const)
    c.stamp(x, y, [".mm.", "mlmd", "mmmd"], { d: metal[0], m: metal[1], l: metal[2] });

  const head = drawTiltedFace(c, fennickHead, "22,9 46,9 46,17 41,15 36,13 30,13 25,14 22,17");
  c.fill("42,29 42,37 36,42 33,42 35,38 38,34", skin[2], head);
  c.edge(head, skin[1], "right");
  c.rim(head.map((on, i) => (i % 72 < 32 ? on : 0)), fennickHead.line);
  c.fill("27,12 31,10 34,11 30,13", skin[5], head);
  c.line("26,17.6 31,16.6 37,17.4", skin[2], head);
  c.line("26,20 31,19 38,20", skin[2], head);

  const key = {
    k: "#2b1820", w: "#fffdf4", s: "#cfc6c4", p: iris[0], d: iris[1], i: iris[2], l: iris[4], r: skin[1], q: skin[2], h: skin[5],
    b: hair[2], B: hair[1], W: hair[4], m: "#84404c", g: gold[3], y: gold[5], G: gold[1],
  };
  // Eyes narrowed over the rims, thin brows raised.
  c.stamp(29, 21, [
    "....WWWWb.",
    "..WWWbbbbb",
    ".Wbb......",
    "..........",
    "...rrrrr..",
    "..kkkkkkk.",
    "..wdpdwskr",
    "..rlirrr.r",
    "....qq....",
  ], key);
  c.stamp(22, 22, [
    ".WWW..",
    "WWbbb.",
    "......",
    "......",
    "..rrrr",
    ".kkkkk",
    "..dpdw",
    "..lir.",
  ], key);
  // The long nose, hooked, its tip over the lip.
  c.stamp(20, 28, ["...hhq", "...hhq", "..ohhq", ".ohhhq", "ohhhhq", "ohhhqq", "ohhqqr", ".ooor."], { ...key, o: fennickHead.line, h: skin[4] });
  // The half-moon spectacles, and their arm to the ear.
  c.stamp(29, 30, [
    "gggggggggggg.",
    "gyw...wwg...g",
    "gw...wq.g....",
    ".g.....g.....",
    "..ggggg......",
  ], { ...key, w: "#ffffff" });
  c.stamp(23, 30, ["ggggg", "wq..g", "...g.", "ggg.."], { ...key, w: "#ffffff" });
  c.line("31,37 33,39 33.4,41", skin[1], head);
  // A thin straight mouth, turned down at the end.
  c.stamp(26, 39, ["mmmmmm.", "...qq.m", ".qqq..."], key);

  const ear = c.fill("41,24 44.4,21.6 47,24 46,30.6 42.4,34", skin[3]);
  c.edge(ear, skin[1]);
  c.stamp(43, 25, ["qq", ".r", ".r", "r."], key);

  // Hair: what's left, combed straight back; whiskers before the ear.
  const before = c.pixels.slice();
  const cap = c.fill("28,12.4 31,8.4 36.4,7 42.4,8 47.6,12 49.6,18 49.4,26 47,33 45.6,31 47,24 45,21 42,23 41,18 37,13", hair[3]);
  const back2 = locks(c, hair, [
    { through: "44,19 48,24 47,36", wide: 4.6, tone: 2, seam: 1 },
    { through: "41,18 46,17.6 49,24", wide: 5, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "37,13.6 43,13 49,19", wide: 5, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "32,12 38,8.6 46,12.6", wide: 5, tone: 3, seam: 1, shine: [0.25, 0.6] },
  ], cap);
  softenSeams(c, hair, back2);
  trimToDome(c, hair, back2, cap, before);
  const whisker = c.fill("41,24 43,25 42.6,33 40,38 38.6,37 40,31", hair[3]);
  c.line("42,26 41.6,32 39.6,36", hair[4], whisker);
  c.edge(whisker, hair[2], "left");
  return c;
}
