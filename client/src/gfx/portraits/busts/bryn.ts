/** Bryn, who burns charcoal in the Mistwood: young, broad and blunt, soot to the eyebrows, her axe on her back. */
import { Canvas } from "../canvas.js";
import { drawFeatures } from "../features.js";
import { FOLK } from "../folk-a.js";
import { locks, softenSeams } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { EYES, HAIRS, SKIN } from "../ramps.js";

const { soot, crimson, apron, steel } = FOLK;
const hair = HAIRS.black, skin = SKIN.light, iris = EYES.amber;

/** Broad and short, full in the cheek. */
export const brynHead: TiltedHead = {
  skin, line: "#98403c",
  face: {
    top: 14,
    rows: `22-45 22-45 22-45 22-45 22-45 22-45 22-45 22-45 22-45 22-45 22-45 22-45 22-45 22-45 21-45 21-45 21-45 22-45 22-45 22-45
      22-45 22-44 22-43 22-42 23-41 24-40 25-39 26-38 28-36`,
  },
  chinTo: 36,
  neck: "31.4,36 33,44 32.6,56 45,56 46.4,50 44.6,43 44.6,34 42,32",
  shade: "28,34 31,43 31,57 34.6,57 35.4,48 40,45 45,38 46,30",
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
  const far = c.fill("27,48 15,51 7,57 3,64 2,72! 26,72! 28,58", soot[3]);
  c.fill("15,53 9,58 6,65 6,72! 11,72! 12,63 18,56", soot[4], far);
  c.line("20,58 17,64 18,72", soot[1], far);
  c.edge(far, soot[0]);
  const chest = c.fill("27,48 20,54 19,72! 55,72! 56,56 48,47", soot[2]);
  c.edge(chest, soot[0]);
  const near = c.fill("47,48 57,49 65,54 69,62 70,72! 47,72! 46,58", soot[3]);
  c.fill("46,57 50,60 53,72! 47,72!", soot[1], near);
  c.fill("55,52 60,53 65,58 64,62 58,56", soot[4], near);
  c.line("60,62 62,66 61,72", soot[1], near);
  c.edge(near, soot[0]);
  const patch = c.fill("55,61 61,60 62,66 56,67", apron[2]);
  c.edge(patch, apron[0]);
  for (const [x, y] of [[54, 62], [58, 59], [62, 63], [58, 67], [55, 65]] as const) c.dot(x, y, apron[5]);
  // The leather straps that hold the axe.
  const strap = c.fill("19,58 24,55 48,67 50,72! 40,72!", apron[3]);
  c.fill("19,60 24,58 46,69 47,72! 40,72!", apron[2], strap);
  c.edge(strap, apron[0]);
  c.stamp(33, 61, ["kkkk", "ksSk", "kSkk", "kssk", "kkkk"], { k: steel[0], s: steel[4], S: steel[3] });

  drawTiltedNeck(c, brynHead);
  // A coarse shirt, and the coat's turned-up collar.
  const shirt = c.fill("29,52 34,56 47,52 45,60 36,63 30,59", "#8d8078");
  c.edge(shirt, "#3d3438");
  c.line("37,56 37,62", "#5d5254", shirt);
  const right = c.fill("36,63 42,57 47,50 49,43 54,45 55,52 49,60 40,67", soot[4]);
  c.fill("38,65 46,59 53,49 55,52 49,60 40,67", soot[2], right);
  c.edge(right, soot[0]);
  const left = c.fill("28,46 30,53 34,61 33,65 26,59 23,52 25,48", soot[4]);
  c.fill("23,52 28,58 33,64 27,61", soot[2], left);
  c.edge(left, soot[0]);

  const head = drawTiltedFace(c, brynHead, "20,12 48,12 47,27 43,25 40,22 33,21 26,22 20,25");
  const key = { r: skin[1], q: skin[2], m: "#8c3a3a", t: "#d77f74", f: "#e0a184", g: "#d9b9a8" };
  // Soot wiped across the cheek.
  c.fill("37,36 41,33 44,32 44,34 41,36 38,38", key.g, head);
  drawFeatures(c, { iris, skin, line: brynHead.line, lids: "round", brows: "straight", nose: "small", lash: "#1c1014", brow: ["#211e2a", "#211e2a"], white: "#fff8ee", shade: "#cbbab0" });
  for (const [x, y] of [[28, 34], [30, 35], [32, 34], [23, 36]] as const) c.dot(x, y, key.f);
  c.stamp(27, 38, ["mmmmmm", ".ttt..", "..q..."], key);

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
