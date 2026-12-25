/**
 * Osric of House Vantmere, King of Highmere: past sixty and heavy with it, long silver hair under a plain old crown,
 * half-shut gold eyes that miss nothing, a hawk's nose, an ermine mantle over oxblood.
 */
import { Canvas } from "../canvas.js";
import { locks, softenSeams } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { CLOTH, ELDER, EYES, METAL, SKIN } from "../ramps.js";

const { oxblood, oxbloodLit: velvet } = CLOTH, { gold } = METAL, { cream: ermine } = ELDER;
const hair = ELDER.hoar, skin = SKIN.light, iris = EYES.gold;

/** Long and heavy: full cheeks gone to jowl beside a broad, deep chin. */
export const osricHead: TiltedHead = {
  skin, line: "#a04743",
  face: {
    top: 15,
    rows: `22-45 22-45 22-45 22-45 22-45 21-45 21-45 21-45 22-45 22-45 22-45 21-45 21-45 21-45 21-45 21-45 21-45 21-45 21-45 21-45 21-45 21-45
      22-45 22-44 22-44 22-43 23-43 24-42 25-41 26-40 27-39 28-38 30-36`,
  },
  chinTo: 37,
  neck: "31,40 32,48 30,58 45,58 49,48 46,42 45,34 38,34",
  shade: "29,38 31,49 30,58 34,58 35,51 41,47 45,42 46,32",
};

export function osric(): Canvas {
  const c = new Canvas(72, 72);
  // No gap between the neck and the hair behind it.
  c.fill("44,38! 49,38! 49,45! 44,45!", hair[1]);

  // Long hair behind, down on the mantle.
  c.rim(locks(c, hair, [
    { through: "48,18 53.6,32 56,55", wide: 10, root: 0.8, tone: 1, seam: 0 },
    { through: "46,24 51,40 51,56", wide: 11, root: 0.8, tone: 1, seam: 0 },
    { through: "22,24 18,38 17,52", wide: 8, root: 0.8, tone: 1, seam: 0 },
  ]), hair[0]);

  // The mantle, and the coat it opens on.
  const mantle = c.fill("26,50 14,54 6,59 2,66 1,72! 71,72! 70,63 64,56 54,51 46,49", velvet[2]);
  c.fill("10,58 5,63 3,72! 10,72! 12,65", velvet[3], mantle);
  c.fill("60,58 66,61 69,72! 60,72! 59,66", velvet[3], mantle);
  c.line("17,64 15,72", velvet[1], mantle);
  c.line("57,66 57,72", velvet[1], mantle);
  c.line("64,65 65,72", velvet[1], mantle);
  c.edge(mantle, velvet[0]);
  const coat = c.fill("29,54 41,54 44,72! 24,72!", oxblood[2]);
  c.fill("33,56 39,56 41,72! 34,72!", oxblood[3], coat);
  c.line("32,58 31,72", oxblood[0], coat);
  for (const y of [66, 70]) c.stamp(31, y, ["yg", "GG"], { y: gold[4], g: gold[2], G: gold[0] });

  // The neck, in a high collar.
  drawTiltedNeck(c, osricHead);
  c.line("36,53 41,50 45,45", skin[1]);
  const collar = c.fill("28,49 31,54 35,56.6 41,54 46,49 50,44 53,47 52,54 45,60 35,62 28,58 25,53", oxblood[3]);
  c.fill("29,56 36,60 46,58 52,51 52,55 45,61 35,63 28,59", oxblood[1], collar);
  c.edge(collar, oxblood[0]);
  c.line("28.6,50 31,54.4 35,57 41,54.6 46,49.6 50,45", gold[4], collar);

  // Ermine over both shoulders, falling to the clasp, with its black tails.
  const cape = c.fill("26,51 17,53 10,57 8,62 13,66 21,66 28,64.6 33,66 40,65 50,67 60,65 66,61 64,56 57,51.6 52,49 47,56 40,60.6 34,61.6 28,58", ermine[3]);
  c.fill("8,61 14,63 22,63 30,62 36,64 44,62.6 54,64 66,58 66,64 54,69 40,67 33,68 20,69 9,66", ermine[2], cape);
  c.fill("55,52.6 61,55 63,59 57,57.6", ermine[4], cape);
  c.fill("14,56.6 19,54.6 22,56 16,59", ermine[4], cape);
  c.edge(cape, ermine[0]);
  for (const [x, y] of [[14, 60], [21, 58], [25, 63], [47, 60], [53, 56], [55, 62], [61, 59], [42, 64], [18, 64]] as const) c.stamp(x, y, ["k", "k"], { k: "#241a26" });
  c.stamp(31, 58, [
    ".gggg.",
    "gyyygG",
    "gyrRgG",
    "ggRDgG",
    ".gggG.",
    "..GG..",
  ], { g: gold[3], y: gold[5], G: gold[1], r: "#f08a7c", R: velvet[3], D: velvet[1] });

  drawTiltedFace(c, osricHead, "20,14 48,14 47,28 44,24 40,20 32,18.6 26,19.6 21,23");
  const key = {
    k: "#33161c", w: "#fff6ec", s: "#d0bdbb", p: iris[0], d: iris[1], i: iris[2], l: iris[4],
    r: skin[1], q: skin[2], h: skin[4], H: "#fff6ea", B: hair[3], b: hair[2], g: hair[1], m: "#8c3a3c", t: "#cf7a6e",
  };
  // Heavy lids that half cover the eye, a pouch under each, and a frown worn in.
  c.stamp(30, 23, [
    "....bBBBb.",
    ".bBBBBBBBb",
    "bBBbbg.ggg",
    ".gg.......",
    "..hhhhhhq.",
    "..qqqqqqrr",
    ".kkkkkkkk.",
    "..wdpdsk..",
    "..silisr..",
    "...rrrrq..",
    ".q......q.",
    "..qqqqqq..",
  ], key);
  c.stamp(21, 24, [
    "..bBBb.",
    ".BBBBBb",
    ".bBbbg.",
    "..gg...",
    ".hhhh..",
    ".qqqqr.",
    ".kkkkk.",
    ".wdpk..",
    ".wils..",
    "..rrr..",
    ".q...q.",
    "..qqq..",
  ], key);
  c.line("29,25 29.4,27", skin[1]);
  // A hawk's nose: high at the bridge, long, its tip turned down.
  c.stamp(22, 28, [
    ".....q..",
    ".....q..",
    ".....q..",
    "....hqr.",
    "....hqr.",
    "...hhqr.",
    "..hhhqr.",
    ".hhhqqr.",
    "..rrmrr.",
    "..qr....",
  ], key);
  // The fold from nose to mouth, a long level mouth, the jowl.
  c.line("31,36 34.4,38.6 35.8,41", skin[2]);
  c.stamp(26, 41, ["........r", "mmmmmmmmm", ".tttttt..", "..qqqq..."], key);
  c.line("38,41 38,44 36,46", skin[2]);
  c.stamp(29, 46, ["hhh"], key);

  // Hair: from under the crown, loose and straight on both sides.
  const cap = c.fill("21,24 20,18 22,13.6 27,11 35,10.4 43,11 48.6,14 51.4,19 52,28 51,38 48,40 46,32 44.6,25 41,20 33,17.6 26,18.4 22.6,22", hair[2]);
  const fall = locks(c, hair, [
    { through: "46,14 53,24 55,42 53.6,60", wide: 9, root: 0.8, tone: 2, seam: 0, shine: [0.2, 0.36] },
    { through: "42,13 49.6,22 51.6,40 50,63", wide: 8.4, root: 0.8, tone: 3, seam: 1, shine: [0.22, 0.4] },
    { through: "37,12 45,18 48.4,30 47,51", wide: 7, root: 0.8, tone: 3, seam: 1, shine: [0.28, 0.46] },
    { through: "34,13 41,17 44.8,25 45,37", wide: 4.6, tone: 3, seam: 1, shine: [0.35, 0.6] },
    { through: "28,12 21.4,18 19.4,30 19,54", wide: 6.4, root: 0.8, tone: 3, seam: 0, shine: [0.2, 0.38] },
    { through: "31,13 25,16 22,21 20.6,32", wide: 4.6, tone: 3, seam: 1, shine: [0.35, 0.6] },
  ], cap);
  softenSeams(c, hair, fall);
  c.rim(fall, hair[0]);

  // The crown: a broad band of old gold with five blunt points, a garnet at the front.
  const points = "18.6,18.4! 17.6,8! 22,12! 24.6,5.6! 29,10! 34,3.6! 39,10! 44.4,5.6! 47.4,12! 53,8! 53,19.4! 48,16.6! 41,14.8! 33,14.2! 25,15.4!";
  const crown = c.fill(points, gold[3]);
  c.fill("42,4 54,6 54,21! 48,17 42,15", gold[2], crown);
  c.edge(crown, gold[0]);
  c.line("19,15.4 25,12.6 33,11.4 41,12 48,13.8 52,16.4", gold[1], crown);
  c.line("20,16 26,13.4 33,12.4 40,12.8", gold[4], crown);
  c.line("33.6,6 33.6,10", gold[4], crown);
  c.line("24.4,8 24.4,11", gold[4], crown);
  c.line("44.4,8 44.4,11", gold[3], crown);
  for (const [x, y] of [[34, 3], [24, 5], [44, 5]] as const) c.stamp(x - 1, y, ["yy", "yg"], { y: gold[5], g: gold[3] });
  c.stamp(32, 9, [".g.", "grg", "gRg", "gDg", ".g."], { g: gold[1], r: "#f59a8a", R: velvet[4], D: velvet[2] });
  return c;
}
