/**
 * Garrick, the smith: the biggest man in the market, dark and square, his hair cropped off a high brow, the nose broken
 * once, a sweat cloth of crimson at his throat and a scorched hide apron over soot-black wool.
 */
import { Canvas } from "../canvas.js";
import { CLOTH_B, ear } from "../folk-b.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { ACCENTS, EYES, HAIRS, METAL, SKIN } from "../ramps.js";

const { soot, hide } = CLOTH_B, { brass } = METAL, { crimson } = ACCENTS;
const hair = HAIRS.black, skin = SKIN.dark, iris = EYES.gold;

/** A slab of a jaw, as wide at the mouth as at the brow, on a bull's neck. */
export const garrickHead: TiltedHead = {
  skin, line: "#4a1f17",
  face: {
    top: 14,
    rows: `21-46 21-46 21-46 21-46 21-46 21-46 21-46 20-46 20-46 20-46 21-46 21-46 21-46 21-46 20-46 20-46 20-46 20-46 20-46 21-46 21-46 21-45
      21-45 21-45 21-44 21-44 22-43 22-42 23-41 24-40 25-39 26-38 28-36`,
  },
  chinTo: 36,
  neck: "30,38 31,46 29,58 46,58 52,48 48.6,42 48,34 38,32",
  shade: "28,36 30,47 29,58 32,58 34,50 40,47.6 46,42 49,36 48,30",
};

export function garrick(): Canvas {
  const c = new Canvas(72, 72);

  // The black wool shirt, over a smith's shoulders.
  const far = c.fill("27,49 16,51 8,55 3,62 1,72! 22,72! 25,60", soot[2]);
  c.fill("16,53 9,57 5,64 4,72! 10,72! 11,64 18,57", soot[3], far);
  c.line("19,59 15,65 14,72", soot[1], far);
  c.edge(far, soot[0]);
  const chest = c.fill("27,50 20,54 17,62 18,72! 58,72! 60,61 56,53 47,49", soot[2]);
  c.edge(chest, soot[0]);
  const near = c.fill("48,51 58,51 66,55 71,63 72,72! 50,72! 48,62", soot[3]);
  c.fill("48,58 53,63 55,72! 50,72!", soot[1], near);
  c.fill("53,62 57,66 59,72! 55,72!", soot[2], near);
  c.fill("57,53 63,55 67,60 66,63 61,58", soot[4], near);
  c.line("70,65 65,68 62,72", soot[1], near);
  c.line("62,63 60,67", soot[2], near);
  c.edge(near, soot[0]);

  // The apron: thick hide, its bib hung from two straps.
  const bib = c.fill("25,60! 47,60! 50,72! 21,72!", hide[3]);
  c.fill("25,60! 28,60! 26,72! 21,72!", hide[1], bib);
  c.fill("41,60! 47,60! 50,72! 44,72!", hide[2], bib);
  c.fill("30,63 36,62.6 37,66 31,67", hide[4], bib);
  c.line("30,69 35,70.6 41,70", hide[2], bib);
  c.edge(bib, hide[0]);
  c.line("25,61.5 47,61.5", hide[4], bib);
  const farStrap = c.fill("24,50! 28,51! 29,61! 25,61!", hide[2]);
  c.edge(farStrap, hide[0]);
  const strap = c.fill("49,49! 53.6,50! 47.6,62! 43,62!", hide[3]);
  c.edge(strap, hide[0]);
  c.line("50,51 45.6,60", hide[4], strap);
  c.stamp(43, 60, [".yy.", "yYbg", "ybgG", ".gG."], { y: brass[4], Y: brass[5], b: brass[2], g: brass[2], G: brass[0] });
  c.stamp(25, 60, [".y.", "ybG", ".G."], { y: brass[3], b: brass[2], G: brass[0] });

  // Neck and the cloth knotted round it.
  drawTiltedNeck(c, garrickHead);
  c.line("44,41 42,47 38,52", skin[1]);
  const cloth = c.fill("27,49 31,54 37,55.6 44,52.6 50,46.6 53,48 53,53 47,58 38,61 30,59.6 26,55", crimson[2]);
  c.fill("28,51 32,55.6 38,57 45,54 51.4,48 51,51 45,56 37,59 30,57", crimson[3], cloth);
  c.line("30,55 36,57.4 43,55.6", crimson[4], cloth);
  c.line("46,57 50,53 52,49.6", crimson[1], cloth);
  c.edge(cloth, crimson[0]);

  const face = drawTiltedFace(c, garrickHead, "20,13 48,13 48,24 45,24 43,19 36,17.6 28,17.6 22,19 20,22");
  const key = {
    k: "#1c0b0b", w: "#f6e6cf", s: "#b79c8b", p: iris[0], d: iris[1], i: iris[2], l: iris[3], L: iris[4],
    r: skin[1], q: skin[2], h: skin[4], H: skin[5], B: hair[0], b: hair[1], m: "#3c1512", t: "#84473c",
  };
  const c4 = skin[4];
  // A day's beard over the lip and the whole jaw, inside its line and under everything else.
  const outline = c.pixels.slice();
  const beard = "#7f4b36";
  c.fill("25,38 33,36.6 37,39 45,33 45,39 41,43 36,45.6 29,45.6 24,41", beard, face);
  c.stamp(26, 43, ["hhhhh"], key);
  for (const [x, y] of [[24, 40], [26, 42], [36, 43], [38, 41], [40, 39], [42, 37], [43, 40], [40, 42], [37, 45], [33, 45], [44, 35]] as const) c.dot(x, y, skin[1], face);
  outline.forEach((p, i) => { if (face[i] && (p === garrickHead.line || p === skin[1])) c.pixels[i] = p; });
  // Light on the brow, the near cheekbone and the chin.
  c.stamp(27, 18, ["..hhhhh..", ".hhhhhhh.", "...hhh..."], key);
  c.stamp(36, 33, [".hhhh", "hhhh.", ".h..."], { h: c4 });
  c.stamp(30, 23, [
    "...BBBBBB.",
    ".BBBBBBBBB",
    "BBBBb..bbB",
    ".qrrrrrr..",
    ".kkkkkkkk.",
    ".kswdpwskk",
    "..wldpls.r",
    "...rrrrr..",
    "....qqq...",
  ], key);
  c.stamp(20, 24, [
    ".BBBBb..",
    "BBBBBBB.",
    ".b.bbBB.",
    ".qrrrr..",
    ".kkkkkk.",
    ".wdpwk..",
    ".wldlr..",
    "..rrr...",
  ], key);
  // The nose: wide, its bridge knocked out of line.
  c.stamp(22, 30, [
    "...hr...",
    "...hhr..",
    "...hhr..",
    "..hHhq..",
    ".hHHhhr.",
    ".rhhhhr.",
    ".qmrrmq.",
  ], key);
  c.stamp(25, 40, [".mmmmmmmm.", "m.tttttt.m", "...qqqq..."], key);
  // Lines worn in by the heat: across the brow, from the nose, at the eye's corner.
  c.line("26,20.6 31,20 37,20.6", skin[2], face);
  c.line("30.6,35.6 33.6,37.6 35.4,40", skin[1], face);
  c.dot(41, 30, skin[1]);
  c.dot(40, 31, skin[2]);
  // An old burn on the near cheek.
  c.stamp(39, 32, ["..s.", ".sSs", "sSs.", ".s.."], { s: "#a9674f", S: "#c98a72" });

  ear(c, skin, "46,25 49.4,23.4 51.6,26 50.8,31 47.6,35.4 45.6,34", [[47, 27], [48, 26], [49, 26], [48, 30], [47, 31], [48, 29]]);

  // Close-cropped, high at the temples, no more than a nap over the skull; short sideburns.
  const crop = c.fill("21.4,21! 20.4,17 21.6,13.4 25,10.4 30,8.6 35.6,8 41,8.6 45.6,10.8 49,14.4 50.4,18.6 50.4,23 48.6,24 46.8,26 46.8,33! 44.4,31! 44.4,23! 41,20.6! 39,17.4! 34,16 28,16.4 24,17.4!", hair[2]);
  c.fill("43,9 48,12 51,18 51,24 47,25 46.8,33! 44,31! 45,20", hair[1], crop);
  c.fill("25,12.6 30,10 36,9.6 40,11 34,12.6 28,14", hair[3], crop);
  for (const [x, y] of [[28, 11], [31, 10], [34, 10], [37, 11], [32, 12], [29, 13]] as const) c.dot(x, y, hair[4], crop);
  for (const [x, y] of [[36, 14], [40, 13], [43, 15], [32, 15], [39, 16], [27, 15], [43, 19], [41, 18], [24, 15]] as const) c.dot(x, y, hair[1], crop);
  // Going grey at the temple.
  for (const [x, y] of [[46, 24], [48, 21], [45, 27], [46, 29], [45, 22], [47, 18], [45, 31]] as const) c.dot(x, y, hair[4], crop);
  c.edge(crop, hair[0]);
  return c;
}
