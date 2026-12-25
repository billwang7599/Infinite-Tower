/**
 * Hesper Wainwright, who keeps the Gilded Door: past thirty and sharp as a tack, a long oval face with one eyebrow
 * already up, a sleek red bob cut to the jaw and tucked behind an ear with a gilt hoop, moss wool over linen.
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
  neck: "31.4,38 32,43 31.4,47 29,56 43,56 47.6,46.6 44,43 42.6,39 42.6,34 38,33",
  shade: "30,36 31,45 30,54 33,54 33.6,47.4 38,43.6 43,37.6 44,32",
};

export function hesper(): Canvas {
  const c = new Canvas(72, 72);

  c.rim(locks(c, hair, [
    { through: "45,18 48.6,29 46,41", wide: 9, root: 0.9, tone: 1, seam: 0 },
    { through: "43,26 44,34 42.6,42", wide: 6, root: 0.9, tone: 1, seam: 0 },
  ]), hair[0]);

  // A linen shift, wide at the neck, under a bodice and short moss sleeves.
  const far = c.fill("26.7,47 18.4,50 11.1,55 6.9,61 5.9,72! 23.6,72! 25.6,57", moss[2]);
  c.fill("17.3,52 12.1,57 10,72! 15.2,72! 16.3,61 21.5,54", moss[3], far);
  c.line("20.4,56 17.3,62 17.3,72", moss[1], far);
  c.edge(far, moss[0]);
  const chest = c.fill("27.7,47 20.4,52 19.4,60 20.4,72! 56.8,72! 57.9,58 54.8,50 46.4,46", linen[3]);
  c.fill("19.4,72! 19.4,56 24.6,52 26.7,72!", linen[2], chest);
  c.fill("32.9,56 41.2,55 43.3,60 34,61", linen[4], chest);
  c.edge(chest, linen[0]);
  const neck = drawTiltedNeck(c, hesperHead);
  c.line("32.9,53 38.1,50 44.4,49.4", skin[2], neck);
  c.line("38.1,42 36.5,47 35,51", skin[2], neck);
  const hem = c.fill("26.7,47 29.8,53 35,56.6 41.2,55 46.4,49 48.5,46 51.2,48 48.5,54 42.3,59 34,60 27.7,57 24.2,51", linen[4]);
  c.fill("25.6,53 29.8,57 35,59 42.3,58 48.5,53 48.5,56 42.3,60 34,61 27.7,58", linen[2], hem);
  c.edge(hem, linen[0]);
  for (const [x, y] of [[29, 55], [33, 57], [38, 58], [43, 55], [47, 51]] as const) c.dot(x, y, linen[1], hem);
  const bodice = c.fill("21.5,60! 28.8,62! 36,63! 44.4,61! 52.7,56! 54.8,72! 20.4,72!", moss[3]);
  c.fill("21.5,60! 26.7,61! 26.7,72! 20.4,72!", moss[1], bodice);
  c.fill("44.4,61! 52.7,56! 54.8,72! 46.4,72!", moss[2], bodice);
  c.edge(bodice, moss[0]);
  c.line("22.5,61.6 28.8,63 36,64 44.4,62 51.6,58", moss[4], bodice);
  const near = c.fill("48.5,47 56.8,49 64.1,54 68.3,61 69.3,72! 51.6,72! 49.6,58", moss[3]);
  c.fill("49.6,54 53.7,60 55.8,72! 51.6,72!", moss[1], near);
  c.fill("53.7,59 57.9,63 58.9,72! 55.8,72!", moss[2], near);
  c.fill("55.8,51 61,54 64.1,59 61,59", moss[4], near);
  c.line("67.2,62 63.1,65 61,72", moss[1], near);
  c.edge(near, moss[0]);
  // A cloth over her shoulder, ready for the next table.
  const cloth = c.fill("50.6,46! 61,49! 63.1,72! 49.6,72!", orange[3]);
  c.fill("50.6,46! 54.3,47! 53.7,72! 49.6,72!", orange[2], cloth);
  c.fill("55.8,49 58.9,50 60,58 56.8,58", orange[4], cloth);
  c.line("56.8,58 56.8,72", orange[2], cloth);
  c.edge(cloth, orange[0]);
  c.line("51.6,63.6 61.6,63.6", linen[4], cloth);
  c.line("51.6,65.6 61.6,65.6", linen[4], cloth);
  // The house keys, on a cord.
  c.line("29.8,53 30.8,58 34,61", hide[1]);
  c.line("45.4,51 41.2,57 36,61", hide[1]);
  c.stamp(31, 58, [
    "..GGG..",
    ".GyyyG.",
    "Gy.G.yG",
    "GgG.GgG",
    ".GgggG.",
    "..GgG..",
    "..GyGG.",
    "..GygyG",
    "..GyGG.",
    "..GygyG",
  ], { g: gold[3], y: gold[4], G: gold[0] });

  drawTiltedFace(c, hesperHead, "20,13 48,13 46,27 43,24 39,19 34,18 29,20 25,24 20,30");
  const key = {
    k: "#2c1216", w: "#fffaf2", s: "#d3c2b6", p: iris[0], d: iris[1], i: iris[3], l: iris[4], L: iris[5],
    r: skin[1], q: skin[2], h: skin[4], H: skin[5], b: hair[2], B: hair[1], m: "#8c2a30", t: "#c8504a", T: "#e58a78", c: "#e6a486",
  };
  // One brow lifted, the other level: she's heard this one before.
  c.stamp(29, 19, [
    "..........",
    "....BBBBB.",
    "..BBBbbbBB",
    ".BBb......",
    "..........",
    "...rrrrr..",
    "..kkkkkkkk",
    ".kkkkkkkkk",
    ".kwwdddwkk",
    "..widpwds.",
    "..widpdis.",
    "..silLis..",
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
    ".wddwk.",
    ".wdpdw.",
    ".wdpd..",
    ".rlLr..",
    "..rr...",
  ], key);
  // A slim straight nose.
  c.stamp(23, 31, ["...q", "...q", "..hq", "..hq", ".hhr", "..rr"], key);
  // A painted, crooked half-smile, and the mole beside it.
  c.stamp(26, 37, [
    ".......mm",
    ".ttmttmm.",
    "mmmmmmm..",
    ".tTTt....",
    "..qqq....",
  ], key);
  c.dot(37, 36, "#5b2420");
  c.stamp(34, 33, [".chh.", "cchh.", ".cc.."], key);

  const bare = c.pixels.slice();
  ear(c, skin, "43,26 46,24.4 47.6,27 46.6,31.4 43.8,34", [[45, 27], [45, 28], [45, 31]]);
  c.stamp(44, 34, [".gg.", "y..g", "y..G", ".gG."], { y: gold[5], g: gold[3], G: gold[2] });
  const cap = c.fill("21,26 19.4,20 21,14 26,9.6 34,7.6 42,8.6 48,13 50.6,19 50,27 48.6,33 46.6,28 45,25 42,20 36,17 29,18.4 24,24", hair[2]);
  // Parted over the near eye; the far side is one smooth sweep, cut level at the jaw.
  locksOnSkull(c, hair, { cap, bare, brow: "37,14.6 41,18 43.4,24 43.4,29 23,29 24,25 28,20.6 33,18", clumps: [
    { through: "42,11 50,20 50,31 45.6,41", wide: 7, root: 0.7, tone: 2, seam: 0, shine: [0.22, 0.38] },
    { through: "39,10 48.6,16 49.6,24 47.8,32", wide: 6, root: 0.7, tone: 3, seam: 1, shine: [0.26, 0.5] },
    { through: "38,10.6 44,15 46,20 46.4,26", wide: 5, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "37,9.6 26,11.6 19.6,20 20.6,42", wide: 6.4, root: 0.7, belly: 0.6, tone: 3, seam: 0, shine: [0.32, 0.48] },
    { through: "37,10 29,13 23,20 21.8,34", wide: 6, tone: 3, seam: 1, shine: [0.32, 0.54] },
    { through: "37.4,11 32,14.6 26.6,19 23,27", wide: 5.4, tone: 3, seam: 1, shine: [0.32, 0.6] },
  ] });
  return c;
}
