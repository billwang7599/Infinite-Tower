/**
 * Hesper Wainwright, who keeps the Gilded Door: past thirty and sharp as a tack, a long oval face with one eyebrow
 * already up, a sleek red bob cut to the jaw and tucked behind an ear with a gilt hoop, moss wool laced over linen.
 */
import { Canvas } from "../canvas.js";
import { CLOTH_B, ear } from "../folk-b.js";
import { locks, locksOnSkull } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { ACCENTS, CLOTH, EYES, METAL, PLAYER_HAIRS, SKIN } from "../ramps.js";

const { moss, hide } = CLOTH_B, { linen } = CLOTH, { orange } = ACCENTS, { gold } = METAL;
const hair = PLAYER_HAIRS.red, skin = SKIN.tan, iris = EYES.amber;

/** A long oval: high cheekbones, then a clean slant to a firm chin. */
export const hesperHead: TiltedHead = {
  skin, line: "#8a3f30",
  face: {
    top: 15,
    rows: `22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 21-43 21-43 21-43 21-43 21-43 22-43 22-43 22-42 23-42 23-41 23-41
      23-40 24-39 24-38 25-37 25-36 26-35 28-33`,
  },
  chinTo: 33,
  neck: "32,38 33,45 32.6,50 30,60 43,60 47,51 43,47 41.6,41 42,34 38,33",
  shade: "30,36 32,47 31,58 34,58 34.6,49 38,45 42.4,38 43,32",
};

export function hesper(): Canvas {
  const c = new Canvas(72, 72);

  c.rim(locks(c, hair, [
    { through: "45,18 50.4,29 46.4,41", wide: 9, root: 0.9, tone: 1, seam: 0 },
    { through: "43,26 44,34 42.6,42", wide: 6, root: 0.9, tone: 1, seam: 0 },
  ]), hair[0]);

  // A linen shift, wide at the neck, under a laced bodice and short moss sleeves.
  const far = c.fill("27,51 19,54 12,59 8,65 7,72! 24,72! 26,61", moss[2]);
  c.fill("18,56 13,61 11,72! 16,72! 17,65 22,58", moss[3], far);
  c.line("21,60 18,66 18,72", moss[1], far);
  c.edge(far, moss[0]);
  const chest = c.fill("28,51 21,56 20,64 21,72! 56,72! 57,62 54,54 46,50", linen[3]);
  c.fill("20,72! 20,60 25,56 27,72!", linen[2], chest);
  c.fill("33,60 41,59 43,64 34,65", linen[4], chest);
  c.edge(chest, linen[0]);
  const neck = drawTiltedNeck(c, hesperHead);
  c.line("33,57 38,54 44,53.4", skin[2], neck);
  c.line("38,46 36.4,51 35,55", skin[2], neck);
  const hem = c.fill("27,51 30,57 35,60.6 41,59 46,53 48,50 50.6,52 48,58 42,63 34,64 28,61 24.6,55", linen[4]);
  c.fill("26,57 30,61 35,63 42,62 48,57 48,60 42,64 34,65 28,62", linen[2], hem);
  c.edge(hem, linen[0]);
  for (const [x, y] of [[29, 59], [33, 61], [38, 62], [43, 59], [47, 55]] as const) c.dot(x, y, linen[1], hem);
  const bodice = c.fill("22,64! 29,66! 36,67! 44,65! 52,60! 54,72! 21,72!", moss[3]);
  c.fill("22,64! 27,65! 27,72! 21,72!", moss[1], bodice);
  c.fill("44,65! 52,60! 54,72! 46,72!", moss[2], bodice);
  c.edge(bodice, moss[0]);
  c.line("23,65.6 29,67 36,68 44,66 51,62", moss[4], bodice);
  c.stamp(33, 68, ["o...o", ".o.o.", "..o..", ".o.o."], { o: orange[3] });
  const near = c.fill("48,51 56,53 63,58 67,65 68,72! 51,72! 49,62", moss[3]);
  c.fill("49,58 53,64 55,72! 51,72!", moss[1], near);
  c.fill("53,63 57,67 58,72! 55,72!", moss[2], near);
  c.fill("55,55 60,58 63,63 60,63", moss[4], near);
  c.line("66,66 62,69 60,72", moss[1], near);
  c.edge(near, moss[0]);
  // A cloth over her shoulder, ready for the next table.
  const cloth = c.fill("50,50! 60,53! 62,72! 49,72!", orange[3]);
  c.fill("50,50! 53.6,51! 53,72! 49,72!", orange[2], cloth);
  c.fill("55,53 58,54 59,62 56,62", orange[4], cloth);
  c.line("56,62 56,72", orange[2], cloth);
  c.edge(cloth, orange[0]);
  c.line("51,67.6 60.6,67.6", linen[4], cloth);
  c.line("51,69.6 60.6,69.6", linen[4], cloth);
  // The house keys, on a cord.
  c.line("30,57 31,62 34,65", hide[1]);
  c.line("45,55 41,61 36,65", hide[1]);
  c.stamp(31, 62, [
    ".ggg...",
    "g...gg.",
    "g...g.g",
    ".ggy..g",
    "..yg.gG",
    "..y.gy.",
    "..yg.y.",
    "..yG.yg",
    "......G",
  ], { g: gold[3], y: gold[4], G: gold[1] });

  const face = drawTiltedFace(c, hesperHead, "20,13 48,13 46,27 43,24 39,19 34,18 29,20 25,24 20,30");
  const key = {
    k: "#2c1216", w: "#fffaf2", s: "#d3c2b6", p: iris[0], d: iris[1], i: iris[3], l: iris[4], L: iris[5],
    r: skin[1], q: skin[2], h: skin[4], H: skin[5], b: hair[2], B: hair[1], m: "#8c2a30", t: "#c8504a", T: "#e58a78", c: "#e6a486",
  };
  // One brow lifted, the other level: she's heard this one before.
  c.stamp(29, 19, [
    "....BBBB..",
    "..BBbb.BBB",
    ".Bb......B",
    "..........",
    "..........",
    "...rrrrr..",
    "..kkkkkkkk",
    ".kkkkkkkkk",
    ".kwddpdwk.",
    "..wipwis..",
    "..wllLlr..",
    "...rllr...",
    "....qq....",
  ], key);
  c.stamp(21, 22, [
    ".......",
    ".BBBBb.",
    "..bbbB.",
    ".......",
    "..rrr..",
    ".kkkkk.",
    ".kkkkkk",
    ".wdpdw.",
    ".wiwi..",
    ".rlLr..",
    "..rr...",
  ], key);
  // A slim straight nose.
  c.stamp(23, 31, ["...q", "...q", "..hq", "..hq", ".hhr", "..rr"], key);
  // A painted, crooked half-smile, and the mole beside it.
  c.stamp(26, 38, [
    ".......mm",
    ".ttmttmm.",
    "mmmmmmm..",
    ".tTTt....",
    "..qqq....",
  ], key);
  c.dot(37, 38, "#5b2420");
  c.stamp(34, 33, [".chh.", "cchh.", ".cc.."], key);
  c.stamp(27, 44, ["hhh"], key);

  const bare = c.pixels.slice();
  ear(c, skin, "43,26 46,24.4 47.6,27 46.6,31.4 43.8,34", [[45, 27], [45, 28], [45, 31]]);
  c.stamp(44, 34, [".gg.", "y..g", "y..G", ".gG."], { y: gold[5], g: gold[3], G: gold[2] });
  const cap = c.fill("21,26 19.4,20 21,14 26,9.6 34,7.6 42,8.6 48,13 50.6,19 50,27 48.6,33 46.6,28 45,25 42,20 36,17 29,18.4 24,24", hair[2]);
  // Parted over the near eye; the far side is one smooth sweep, cut level at the jaw.
  locksOnSkull(c, hair, { cap, bare, brow: "37,14.6 41,18 43.4,24 43.4,29 23,29 24,25 28,20.6 33,18", clumps: [
    { through: "42,11 51.6,20 51,31 45.6,41", wide: 7.6, root: 0.7, tone: 2, seam: 0, shine: [0.22, 0.38] },
    { through: "39,10 48.6,16 49.6,24 47.8,32", wide: 6, root: 0.7, tone: 3, seam: 1, shine: [0.26, 0.5] },
    { through: "38,10.6 44,15 46,20 46.4,26", wide: 5, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "37,9.6 26,11.6 19.6,20 20.6,42", wide: 6.4, root: 0.7, belly: 0.6, tone: 3, seam: 0, shine: [0.32, 0.48] },
    { through: "37,10 29,13 23,20 21.8,34", wide: 6, tone: 3, seam: 1, shine: [0.32, 0.54] },
    { through: "37.4,11 32,14.6 26.6,19 23,27", wide: 5.4, tone: 3, seam: 1, shine: [0.32, 0.6] },
  ] });
  return c;
}
