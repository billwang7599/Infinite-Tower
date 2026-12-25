/** Corwin, who keeps the east road: a watchman out in every weather, fair beard, creased eyes, arrows at his shoulder. */
import { Canvas } from "../canvas.js";
import { FOLK } from "../folk-a.js";
import { locks, softenSeams } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { CLOTH, EYES, HAIRS, SKIN } from "../ramps.js";

const { slate, chalk, linen } = CLOTH, { apron, steel } = FOLK;
const hair = HAIRS.blonde, skin = SKIN.tan, iris = EYES.blue;

/** Lean, the cheekbone sharp; the beard makes the jaw. */
export const corwinHead: TiltedHead = {
  skin, line: "#7e352b",
  face: {
    top: 14,
    rows: `22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 21-43 21-43 21-43 22-43 22-43 23-43 23-43 23-43
      23-43 23-42 24-42 24-41 24-40 25-39 25-38 26-37 27-36 28-35 30-34`,
  },
  chinTo: 34,
  neck: "31,36 32,46 31,56 44,56 46,50 44,44 44,34 40,32",
  shade: "28,36 31,48 30,58 37,58 38,50 43,45 45,38 45,30",
};

export function corwin(): Canvas {
  const c = new Canvas(72, 72);

  // Arrows at the back, white-fletched.
  for (const [x, y] of [[55, 31], [60, 33], [64, 37]] as const) {
    c.line(`${x + 1.5},${y + 6} ${x - 3},${y + 26}`, apron[4]);
    c.stamp(x - 1, y, [".kkk.", "kwswk", "kwswk", "kwswk", "kSsSk", ".kSk."], { k: chalk[0], w: chalk[5], s: chalk[1], S: chalk[3] });
  }
  const quiver = c.fill("51,45 66,49 62,66 48,62", apron[3]);
  c.edge(quiver, apron[0]);
  c.line("52,47 65,50.6", apron[5], quiver);

  // The hood, down.
  const hood = c.fill("25,46 20,50 21,57 34,62 50,59 55,52 52,44 46,40 40,46", slate[2]);
  c.edge(hood, slate[0]);

  // The road cloak over both shoulders.
  const cloak = c.fill("26,50 16,54 9,60 5,72! 67,72! 65,62 58,55 48,50", slate[3]);
  c.fill("15,57 10,62 8,72! 13,72! 15,64 19,58", slate[4], cloak);
  c.fill("22,58 27,60 26,72! 21,72!", slate[2], cloak);
  c.fill("44,60 49,60 52,72! 45,72!", slate[2], cloak);
  c.fill("54,57 59,59 62,65 58,63", slate[4], cloak);
  c.line("55,62 58,67 58,72", slate[1], cloak);
  c.line("49,61 51,67 51,72", slate[1], cloak);
  c.edge(cloak, slate[0]);
  const jerkin = c.fill("28,58 43,58 45,72! 26,72!", apron[2]);
  c.fill("33,60 40,60 41,72! 34,72!", apron[3], jerkin);
  c.edge(jerkin, apron[0]);
  for (const y of [62, 66, 70]) c.stamp(33, y, ["l.l", ".l."], { l: linen[3] });

  drawTiltedNeck(c, corwinHead);
  // The hood's folds at his throat, bound in white.
  const right = c.fill("33,64 39,58 45,52 47,45 53,46 56,53 50,61 40,67", slate[3]);
  c.fill("36,66 45,60 52,51 56,53 50,61 40,67", slate[2], right);
  c.line("50,48 49,54 44,60", slate[1], right);
  c.edge(right, slate[0]);
  c.line("33.6,64 39,58.4 45,52.4 47,45.6", chalk[3], right);
  const left = c.fill("28,47 29,55 33,63 32,67 24,62 20,54 24,48", slate[4]);
  c.fill("20,55 26,61 32,66 26,65", slate[2], left);
  c.line("25,50 25,56 29,62", slate[2], left);
  c.edge(left, slate[0]);
  c.line("28,47.6 29,55 33,63", chalk[4], left);
  c.stamp(30, 61, [".kkkk.", "ksWSSk", "kWSSdk", "kSSddk", ".kkkk."], { k: steel[0], s: steel[4], W: steel[5], S: steel[3], d: steel[2] });

  const head = drawTiltedFace(c, corwinHead, "20,12 46,12 45,26 42,24 38,20 32,18.4 26,20 20,24");
  c.fill("35,32 40,30.6 41,33 37,34.6", skin[4], head);
  const key = {
    k: "#2a1614", w: "#fff8ee", s: "#c7bcb4", p: iris[0], d: iris[1], i: iris[2], l: iris[4], r: skin[1], q: skin[2], h: skin[4], H: skin[5],
    b: "#8d6f49", B: "#5f4430", m: "#7a3530", c: "#dd9778",
  };
  // Eyes screwed up against weather.
  c.stamp(29, 22, [
    "...bbbbbb.",
    ".bbbBBBBBb",
    ".BBB......",
    "...qqqqq..",
    "..rrrrrrr.",
    ".kkkkkkkkk",
    "..wdpdwskr",
    "..wililr..",
    "...rrrr.rr",
    "....qqqq..",
  ], key);
  c.stamp(21, 23, [
    ".bbbb.",
    "bbBBBb",
    "....BB",
    ".qqqq.",
    ".rrrrr",
    ".kkkkk",
    "..dpdk",
    "..ilw.",
    "..rrr.",
    "...qq.",
  ], key);
  c.stamp(22, 29, ["...hq.", "...hq.", "..hhq.", "..hHhq", ".hhhhr", ".rrqrr"], key);
  c.line("36,30 41,28.6", skin[2], head);

  // The beard: short and full, close to the jaw, the moustache over it.
  const beard = c.fill("44,28 43.6,37 41,42 37,46.4 32,48 27.6,46 24.6,42 23,37 26,36 30,35.4 35,36 38,38 41,34 42.4,28", hair[3]);
  c.fill("44,28 44,38 40,44 34,48 30,47.6 35,44 39,40 42,34", hair[2], beard);
  c.rim(locks(c, hair, [
    { through: "42.6,29 43,35 39.6,42", wide: 3.6, tone: 2, seam: 1 },
    { through: "39,37 39.6,41 35,46.6", wide: 4.6, tone: 2, seam: 1, shine: [0.3, 0.55] },
    { through: "26,40 25.4,43 29,47", wide: 4, tone: 3, seam: 1 },
    { through: "35,40 35.6,43 32,48", wide: 4.4, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "30,41 29,44 31,48", wide: 4, tone: 3, seam: 1, shine: [0.3, 0.6] },
  ], beard), hair[0]);
  c.edge(beard, hair[1], "left");
  c.stamp(26, 39, ["mmmmmm", ".cccc."], key);
  locks(c, hair, [
    { through: "28,36.4 24.6,37 23.4,41", wide: 3, tone: 3, seam: 1, strands: false },
    { through: "28,36.4 33,36.6 36.6,41", wide: 3.4, tone: 3, seam: 1, strands: false, shade: "left" },
  ]);
  c.line("28,36 32,36.4", hair[5]);

  const ear = c.fill("43,26 46,24 48,26.4 47,31.6 43.6,34", skin[3]);
  c.edge(ear, skin[1]);
  c.stamp(45, 27, ["q.", ".r", ".r", "q."], key);

  // Hair: wind-blown, swept back off the brow, sun-bleached at the ends.
  const cap = c.fill("21,24 19.6,18.4 21.4,13 26,9.4 32,7.6 39,7.6 45.4,10 49.6,14.6 51,21 49.4,28 47.6,33 46,26 44,24 42,19 36,16.4 30,16 25,18", hair[2]);
  const blown = locks(c, hair, [
    { through: "44,20 49,25 48,37", wide: 5, tone: 1, seam: 0 },
    { through: "42,14 48.6,19 50.4,29", wide: 5.4, tone: 2, seam: 1, shine: [0.35, 0.55] },
    { through: "38,16 45,17 47.6,27", wide: 5, tone: 3, seam: 1, shine: [0.35, 0.6] },
    { through: "33,15 40,10.6 47.4,13.6 50,20", wide: 6, tone: 3, seam: 1, shine: [0.3, 0.55] },
    { through: "28,16.6 32,10.4 41,9", wide: 6, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "24,18.6 25,13 32,9", wide: 5.4, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "26,13 22,17 21.6,26", wide: 4, tone: 3, seam: 1, shine: [0.3, 0.5] },
    { through: "30,15 27,17.4 27,21.6", wide: 3.4, tone: 3, seam: 1 },
  ], cap);
  softenSeams(c, hair, blown);
  c.rim(blown, hair[0]);
  return c;
}
