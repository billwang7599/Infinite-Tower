/** Edda, captain of the town watch: a square-built soldier in her forties, scarred, plain and tired of burying people. */
import { Canvas } from "../canvas.js";
import { FOLK } from "../folk-a.js";
import { locks, softenSeams } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { CLOTH, EYES, HAIRS, METAL } from "../ramps.js";

const { slate } = CLOTH, { bronze: skin, crimson, steel } = FOLK, { brass } = METAL;
const hair = HAIRS.black, iris = EYES.amber;

/** Strong bones: a flat cheek, a wide chin and a jaw that turns late. */
export const eddaHead: TiltedHead = {
  skin, line: "#57271f",
  face: {
    top: 14,
    rows: `22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 21-44 21-44 21-44 21-44 22-44 22-44 22-44 23-44
      23-44 23-43 23-43 23-42 24-41 24-40 25-39 26-38 26-37 27-36 29-35`,
  },
  chinTo: 36,
  neck: "31,36 32,44 31,54 34,58 46,57 49,48 46.4,43 46.4,34 40,32",
  shade: "29,34 31.6,46 31,57 34.6,57 35.6,48.6 40,45 46.6,37.4 47,30",
};

export function edda(): Canvas {
  const c = new Canvas(72, 72);

  // The tail, tied high and hanging straight.
  c.rim(locks(c, hair, [
    { through: "52,12 60,13 64,22 62,42", wide: 8, root: 0.5, tone: 1, seam: 0 },
    { through: "52,12 58,14 60,24 57,38", wide: 7, root: 0.5, tone: 2, seam: 0, shine: [0.3, 0.45] },
    { through: "53,11 61,12 65.6,20 65,34", wide: 5, root: 0.6, tone: 2, seam: 0, shine: [0.3, 0.5] },
  ]), hair[0]);
  locks(c, hair, [{ through: "46,26 49,32 47,39", wide: 5, tone: 1, seam: 0 }]);

  // The red cloak, thrown back off both shoulders.
  const cloak = c.fill("26,48 13,52 5,59 1,72! 71,72! 70,61 62,52 48,47", crimson[2]);
  c.line("9,60 6,66 5,72", crimson[3], cloak);
  c.line("67,60 68,66 67,72", crimson[3], cloak);
  c.edge(cloak, crimson[0]);

  // A quilted slate coat under a breastplate.
  const coat = c.fill("24,51 15,56 10,63 9,72! 64,72! 64,60 56,52 46,49", slate[2]);
  c.edge(coat, slate[0]);
  const plate = c.fill("26,53 21,59 20,72! 54,72! 55,60 50,53 38,56", steel[3]);
  c.fill("20,60 24,56 26,72! 20,72!", steel[1], plate);
  c.fill("24,57 28,58 31,72! 25,72!", steel[2], plate);
  c.fill("48,56 56,57 54,72! 46,72! 50,64", steel[2], plate);
  c.fill("34,60 41,59 43,64 41,72! 36,72!", steel[4], plate);
  c.line("33,57 33,64 34,72", steel[1], plate);
  c.line("34,58 34,64 35,72", steel[5], plate);
  c.edge(plate, steel[0]);

  // Pauldrons, in three laps.
  const lap = (path: string, light: string, shade: string) => {
    const mask = c.fill(path, steel[3]);
    c.fill(shade, steel[2], mask);
    c.fill(light, steel[4], mask);
    c.edge(mask, steel[0]);
    return mask;
  };
  lap("52,62 61,62 68,62 70,68 69,72! 53,72!", "58,64 63,64 63,66 58,66", "52,66 58,68 70,66 69,72! 53,72!");
  lap("49,57 58,55 67,57 69,64 62,67 50,66", "55,59 62,58 63,61 56,62", "49,62 59,65 70,61 68,66 60,68 50,67");
  lap("47,51 55,49 62,51 66,56 66,60 57,61 48,61", "52,52 57,51 61,53 55,56", "46,57 55,59 66,56 67,61 57,62 48,62");
  c.dot(56, 53, steel[5]); c.dot(57, 52, steel[5]);
  c.stamp(63, 57, ["y"], { y: brass[4] });
  c.stamp(51, 58, ["y"], { y: brass[4] });
  lap("22,54 14,57 9,64 10,69 17,67 21,62", "14,59 17,58 14,63 12,63", "10,66 16,65 21,60 21,63 17,68 10,70");
  lap("25,50 18,52 12,57 12,62 18,61 24,57", "17,54 20,53 18,57 15,58", "12,60 18,59 24,55 24,59 18,62 12,63");

  drawTiltedNeck(c, eddaHead);
  // The gorget, standing round the neck.
  const back = c.fill("45,43 50,41 53,44 52,52 45,53", steel[1]);
  c.edge(back, steel[0]);
  const collar = c.fill("27,47 31,51 36,53 44,50 50,42.6 53.6,45 54,51 48,57 38,61 30,59 25,53", steel[3]);
  c.fill("25,53 31,57 38,59 47,55 54,48 54,52 48,57 38,61 30,59", steel[2], collar);
  c.fill("36,55 43,53 47,49 48,51 43,56 37,58", steel[4], collar);
  c.edge(collar, steel[0]);
  c.line("28,48.6 32,52 37,53.4 44,51 50,43.6", steel[5], collar);
  c.dot(50, 50, brass[4]);
  c.dot(29, 55, brass[4]);
  // The watch's red sash.
  const sash = c.fill("47,59 52,60 44,68 40,72! 33,72! 40,66", crimson[3]);
  c.fill("51,60 53,61 45,69 42,72! 39,72! 45,66", crimson[2], sash);
  c.edge(sash, crimson[0]);

  const head = drawTiltedFace(c, eddaHead, "20,12 46,12 46,22 43,21 38,17.6 30,17 24,18 20,22");
  // The hollow under a hard cheekbone.
  c.fill("44,30 44,38 38,41 35,41 39,37 42,33", skin[2], head);
  c.edge(head, skin[1], "right");
  c.fill("35,33 40,31.6 41,33 37,35", skin[4], head);

  const key = {
    k: "#1d0d10", K: "#52261e", w: "#f7ecdf", s: "#bda99c", p: iris[0], d: iris[2], i: iris[3], l: iris[4], r: skin[1], q: skin[2], h: skin[4], H: skin[5],
    b: "#1f1a22", m: "#5a231f", t: "#9b5042", c: "#e0a78c",
  };
  // Straight heavy brows drawn down, narrow eyes.
  c.stamp(29, 22, [
    "......bbb.",
    "..bbbbbbbb",
    ".bbbbbb...",
    ".q........",
    "..qrrrrrr.",
    ".kkkkkkkkk",
    "..kwdpdwk.",
    "..wwlilsr.",
    "...KKKKK..",
    "..q.qqq...",
  ], key);
  c.stamp(21, 23, [
    ".bb...",
    ".bbbb.",
    "..bbbb",
    ".....q",
    ".rrrr.",
    "kkkkkk",
    ".wdpdk",
    ".wlisr",
    "..KKK.",
    "..qq..",
  ], key);
  // A straight strong nose, and the scar that runs from it over the near cheek.
  c.stamp(23, 29, ["..hq", "..hq", "..Hq", ".hHhq", ".hhhr", ".rqrr"], key);
  c.line("36.5,31.5 36.5,34 38.5,37 38.5,39.5", "#8f4a40", head);
  c.line("37.5,31.5 37.5,34 39.5,37", key.c, head);
  c.stamp(26, 38, ["mmmmmmm", ".ttttq.", "..qqq.."], key);

  // Hair drawn back hard to the tie.
  const cap = c.fill("22,22! 20.4,18 22,13.4 26,9.8 32,7.6 39,7 46,9 51,12.6 52,18 50,24 47,27 44.6,25 43.6,20 39,16.4 32,15.4 26,17", hair[2]);
  const drawn = locks(c, hair, [
    { through: "46,29 47,23 50,17 53,13", wide: 4.6, tone: 2, seam: 1, shade: "right" },
    { through: "44,22 46,18 50,14.6 54,13", wide: 5, tone: 2, seam: 1, shine: [0.3, 0.55] },
    { through: "36,16 42,13 48,12 54,13", wide: 5.4, tone: 2, seam: 1, shine: [0.25, 0.5] },
    { through: "29,16 35,11.6 43,9.6 53,12", wide: 5.4, tone: 2, seam: 1, shine: [0.25, 0.5] },
    { through: "23,19 26,13 33,9.4 42,8.6", wide: 5, tone: 2, seam: 1, shine: [0.3, 0.55] },
  ], cap);
  softenSeams(c, hair, drawn);
  c.rim(drawn, hair[0]);
  // Going grey at the temple.
  c.line("44.6,24.4 46,20 49.6,16", "#8f97b0", drawn);
  c.line("45.6,26 47,21.6 50.6,17", "#5a6079", drawn);
  c.rim(locks(c, hair, [{ through: "26,15 23,18 22.6,28", wide: 2.6, tone: 2, seam: 0 }]), hair[0]);

  const ear = c.fill("44,26 47,24.4 48.6,27 47.4,31.6 44.4,34", skin[3]);
  c.edge(ear, skin[1]);
  c.stamp(45, 28, ["q.", ".r", ".r", "q."], key);

  const tie = c.fill("50,8 54.4,8.6 56,15 51.4,17", crimson[3]);
  c.fill("53,8 56,9 56,16 54,16", crimson[2], tie);
  c.edge(tie, crimson[0]);
  c.line("51.6,10 52.6,14", crimson[5], tie);
  return c;
}
