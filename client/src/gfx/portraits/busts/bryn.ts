/** Bryn, who burns charcoal in the Mistwood: young, broad and blunt, soot to the eyebrows, her axe on her back. */
import { Canvas } from "../canvas.js";
import { FOLK } from "../folk-a.js";
import { locks, softenSeams } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { EYES, HAIRS, SKIN } from "../ramps.js";

const { soot, crimson, apron, steel } = FOLK;
const hair = HAIRS.black, skin = SKIN.light, iris = EYES.amber;

/** Broad and short, full in the cheek, the jaw square and heavy. */
export const brynHead: TiltedHead = {
  skin, line: "#98403c",
  face: {
    top: 14,
    rows: `21-45 21-45 21-45 21-45 21-45 21-45 21-45 21-45 21-45 21-45 21-45 21-45 21-45 20-45 20-45 20-45 20-45 20-45 20-45 20-45
      20-45 21-45 21-45 22-45 22-44 23-43 24-42 25-41 27-40 29-38`,
  },
  chinTo: 38,
  neck: "31,36 32,46 32,56 46,56 47,50 45.4,44 45.4,34 42,32",
  shade: "28,36 31,47 30,58 35,58 36.4,50.6 42,48 47,41.6 48,32",
};

export function bryn(): Canvas {
  const c = new Canvas(72, 72);

  // The axe, slung behind her shoulder.
  const haft = c.fill("55,40 58,39.4 62,62 58,62", apron[3]);
  c.edge(haft, apron[0]);
  const blade = c.fill("52,30 58,31 64,28 70,28 71,34 69,41 64,41 59,39 53,40", steel[2]);
  c.fill("66,28 71,28 71,35 69,41 66,41 67,35", steel[4], blade);
  c.edge(blade, steel[0]);

  // The tail, tied anyhow.
  c.rim(locks(c, hair, [
    { through: "49,12 57,13 60,21 57,31", wide: 9, root: 0.5, tone: 1, seam: 0 },
    { through: "49,11 56,8.6 62,13 63,20", wide: 6, root: 0.5, tone: 2, seam: 0, shine: [0.3, 0.5] },
    { through: "49,12 56,14 57,22 53,30", wide: 6, root: 0.5, tone: 2, seam: 0, shine: [0.3, 0.5] },
  ]), hair[0]);
  locks(c, hair, [{ through: "46,26 50,33 47,41", wide: 6, tone: 1, seam: 0 }]);

  // A heavy black coat, scorched and patched.
  const far = c.fill("27,50 15,53 7,59 3,66 2,72! 26,72! 28,60", soot[3]);
  c.fill("15,55 9,60 6,67 6,72! 11,72! 12,65 18,58", soot[4], far);
  c.line("20,60 17,66 18,72", soot[1], far);
  c.edge(far, soot[0]);
  const chest = c.fill("27,50 20,56 19,72! 55,72! 56,58 48,49", soot[2]);
  c.edge(chest, soot[0]);
  const near = c.fill("47,50 57,51 65,56 69,64 70,72! 47,72! 46,60", soot[3]);
  c.fill("46,59 50,62 53,72! 47,72!", soot[1], near);
  c.fill("55,54 60,55 65,60 64,64 58,58", soot[4], near);
  c.line("60,64 62,68 61,72", soot[1], near);
  c.edge(near, soot[0]);
  const patch = c.fill("55,63 61,62 62,68 56,69", apron[2]);
  c.edge(patch, apron[0]);
  for (const [x, y] of [[54, 64], [58, 61], [62, 65], [58, 69], [55, 67]] as const) c.dot(x, y, apron[5]);
  // The leather straps that hold the axe.
  const strap = c.fill("19,60 24,57 48,69 50,72! 40,72!", apron[3]);
  c.fill("19,62 24,60 46,71 47,72! 40,72!", apron[2], strap);
  c.edge(strap, apron[0]);
  c.stamp(33, 63, ["kkkk", "ksSk", "kSkk", "kssk", "kkkk"], { k: steel[0], s: steel[4], S: steel[3] });

  drawTiltedNeck(c, brynHead);
  // A coarse shirt, and the coat's turned-up collar.
  const shirt = c.fill("29,54 34,58 47,54 45,62 36,65 30,61", "#8d8078");
  c.edge(shirt, "#3d3438");
  c.line("37,58 37,64", "#5d5254", shirt);
  const right = c.fill("36,65 42,59 47,52 49,45 54,47 55,54 49,62 40,69", soot[4]);
  c.fill("38,67 46,61 53,51 55,54 49,62 40,69", soot[2], right);
  c.edge(right, soot[0]);
  const left = c.fill("28,48 30,55 34,63 33,67 26,61 23,54 25,50", soot[4]);
  c.fill("23,54 28,60 33,66 27,63", soot[2], left);
  c.edge(left, soot[0]);

  const head = drawTiltedFace(c, brynHead, "20,12 48,12 47,27 43,25 40,22 33,21 26,22 20,25");
  const key = {
    k: "#1c1014", w: "#fff8ee", s: "#cbbab0", p: iris[0], d: iris[1], i: iris[2], l: iris[3], L: iris[4], r: skin[1], q: skin[2], h: skin[4],
    b: "#211e2a", m: "#8c3a3a", t: "#cf7a70", f: "#d98b72", g: "#c0a197", G: "#98807b",
  };
  // Soot wiped across the cheek and the chin.
  c.fill("35,35.6 40,31.6 45,30 45,33 41,35.6 37,38", key.g, head);
  c.fill("40,33 45,31 45,32.6 41,34.6", key.G, head);
  c.line("38,38.6 43,36", key.g, head);
  c.stamp(31, 41, [".gg.", "gggg"], key);
  c.edge(head, skin[1], "right");
  // Thick straight brows, level eyes, freckles.
  c.stamp(29, 22, [
    "...bbbbbb.",
    ".bbbbbbbbb",
    ".bbb......",
    "..........",
    "...rrrrr..",
    "..kkkkkkk.",
    ".kkwddwskk",
    "..wdpddwk.",
    "..wipilw..",
    "...lLlr...",
    "...rrrr...",
  ], key);
  c.stamp(20, 23, [
    "..bbbb.",
    ".bbbbbb",
    ".....bb",
    ".......",
    "..rrrr.",
    ".kkkkkk",
    "..wddwk",
    "..dpdw.",
    "..ipiw.",
    "..lLr..",
    "..rrr..",
  ], key);
  for (const [x, y] of [[29, 34], [31, 35], [33, 34], [35, 35], [22, 34]] as const) c.dot(x, y, key.f);
  // A short snub nose.
  c.stamp(23, 31, ["..hq.", ".hhq.", "hHhhq".replace("H", "h"), "rqhqr", ".rrr."], key);
  c.stamp(26, 39, ["mmmmmmmm", ".tttttq.", "..qqq..."], key);

  const ear = c.fill("44.6,26 48,24.4 49.6,27 48.4,32 45,34", skin[3]);
  c.edge(ear, skin[1]);
  c.stamp(46, 28, ["q.", ".r", ".r", "q."], key);

  // Hair scraped back under a red band, half of it already loose.
  const cap = c.fill("20.6,24 19.4,18 21.4,13.4 25.4,10 31,7.8 38,7.4 45,9.4 50,13 51,19 49.6,25 47,28 45,26 44,20 38,18 30,17.6 24,19", hair[2]);
  const drawn = locks(c, hair, [
    { through: "45,27 48,22 51,14", wide: 5, tone: 2, seam: 1, shade: "right" },
    { through: "40,17 45,13.6 51,13", wide: 5.6, tone: 2, seam: 1, shine: [0.3, 0.55] },
    { through: "31,16 37,11 48,11.6", wide: 6, tone: 2, seam: 1, shine: [0.25, 0.5] },
    { through: "23,17 28,11 38,8.8", wide: 5.4, tone: 2, seam: 1, shine: [0.3, 0.55] },
  ], cap);
  softenSeams(c, hair, drawn);
  c.rim(drawn, hair[0]);
  const band = c.fill("19.4,17 25,14.6 33,13.4 41,14 47,17 51,20.4 50,24.4 45,21.4 39,18.4 32,17.8 25,19 20,21.6", crimson[3]);
  c.fill("20,20 26,17.6 33,16.4 40,17 46,20 50,23 50,24.4 45,21.4 39,18.4 32,17.8 25,19 20,21.6", crimson[2], band);
  c.line("26,15.6 33,14.4 38,14.8", crimson[4], band);
  c.edge(band, crimson[0]);
  // The loose ends, over the band.
  c.rim(locks(c, hair, [
    { through: "27,17 23,20 21.6,29", wide: 3.4, tone: 2, seam: 0 },
    { through: "31,17.6 28,20 27.6,24", wide: 3, tone: 2, seam: 0 },
    { through: "42,18 44.6,24 43.4,35", wide: 3.6, tone: 2, seam: 0, shine: [0.2, 0.4] },
  ]), hair[0]);
  const tie = c.fill("48,8.6 51.6,9 53.4,14.4 49.6,16", crimson[3]);
  c.edge(tie, crimson[0]);
  c.line("49.6,10.4 50.6,13", crimson[5], tie);
  return c;
}
