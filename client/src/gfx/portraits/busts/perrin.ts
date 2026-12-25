/** Perrin, the barber: slight, vain and quick to grin, blue hair combed to a shine, comb and scissors in the pocket. */
import { Canvas } from "../canvas.js";
import { FOLK } from "../folk-a.js";
import { locks, softenSeams } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { CLOTH, EYES, METAL, PLAYER_HAIRS, SKIN } from "../ramps.js";

const { moss, chalk } = CLOTH, { brass } = METAL, { steel } = FOLK;
const hair = PLAYER_HAIRS.blue, skin = SKIN.tan, iris = EYES.teal;

/** Short and soft, running to a neat pointed chin. */
export const perrinHead: TiltedHead = {
  skin, line: "#8a3a30",
  face: {
    top: 14,
    rows: `22-41 22-41 22-41 22-41 22-41 22-41 22-41 22-41 22-41 22-41 22-41 22-41 21-41 21-41 21-41 22-41 22-41 22-41 22-41 22-41
      22-40 23-40 23-39 24-38 24-37 25-36 26-35 27-34 28-32`,
  },
  chinTo: 32,
  neck: "31,36 32,43 32,56 41,56 42,50 40.6,44 40.6,36 37,32",
  shade: "28,34 31,46 31,58 33,58 33.4,48 37,43 41.4,37 42,30",
};

export function perrin(): Canvas {
  const c = new Canvas(72, 72);

  // Narrow shoulders: shirtsleeves and a green waistcoat.
  const sleeve = c.fill("27,51 18,54 13,60 11,72! 27,72! 28,58", chalk[3]);
  c.fill("21,58 25,58 25,72! 19,72!", chalk[2], sleeve);
  c.line("16,61 15,67 16,72", chalk[2], sleeve);
  c.edge(sleeve, chalk[0]);
  const vest = c.fill("26,52 21,57 20,72! 53,72! 53,57 46,51", moss[3]);
  c.fill("20,58 25,54 26,72! 20,72!", moss[2], vest);
  c.fill("44,60 53,57 53,72! 45,72!", moss[2], vest);
  c.line("35,64 34,72", moss[1], vest);
  c.edge(vest, moss[0]);
  for (const y of [65, 70]) c.stamp(31, y, ["yg", "gG"], { y: brass[4], g: brass[3], G: brass[1] });
  const near = c.fill("47,51 55,52 61,57 64,65 64,72! 49,72! 47,62", chalk[4]);
  c.fill("47,60 51,63 53,72! 49,72!", chalk[2], near);
  c.fill("60,60 65,66 64,72! 59,72!", chalk[3], near);
  c.line("57,62 58,67 57,72", chalk[2], near);
  c.edge(near, chalk[0]);

  drawTiltedNeck(c, perrinHead);
  // A stiff white collar, open at the throat, and a green neckcloth.
  const back = c.fill("40,46 44,43 47,46 47,53 41,54", chalk[2]);
  c.edge(back, chalk[0]);
  const cloth = c.fill("30,54 34,58 41,55 41,60 36,66 32,65 29,60", moss[4]);
  c.fill("34,59 41,56 41,60 36,66 34,64", moss[2], cloth);
  c.edge(cloth, moss[0]);
  const right = c.fill("33,60 38,56 43,51 46,44 49,47 49,54 44,60 38,63", chalk[4]);
  c.fill("36,62 43,58 48,50 49,54 44,60 38,63", chalk[2], right);
  c.edge(right, chalk[0]);
  const left = c.fill("29,48 31,53 33,60 29,62 25,56 26,50", chalk[4]);
  c.fill("25,56 28,58 31,61 29,62", chalk[2], left);
  c.edge(left, chalk[0]);

  // A comb and the scissors, standing in the breast pocket.
  c.stamp(39, 57, [
    ".........sSk",
    "wwww....sSk.",
    "wLLwsk.sSk..",
    "wlllkSsSk...",
    "wLLw.kSk....",
    "wlll.sksk...",
    "wLLwsk..sk..",
    "wlllk.kk.k..",
    "wLLwskkkks..",
  ].map((row) => row.replace(/\./g, " ")), { w: "#5a3a22", L: "#d8b082", l: "#ae7f53", s: steel[5], S: steel[3], k: steel[0] });
  const pocket = c.fill("38,65 50,63 50,72! 39,72!", moss[3]);
  c.edge(pocket, moss[0]);
  c.line("39,66.4 49,64.4", moss[5]);

  const head = drawTiltedFace(c, perrinHead, "20,12 46,12 43,25 40,20 34,17 27,18 23,23");
  const key = {
    k: "#24141a", w: "#ffffff", s: "#c4d2ca", p: iris[0], d: iris[1], i: iris[2], l: iris[3], L: iris[4], r: skin[1], q: skin[2], h: skin[4],
    b: hair[1], B: hair[2], m: "#7a2c2a", t: "#fffaf0", c: "#e6a184",
  };
  // Cat's eyes, tilted up at the corner, one brow higher than the other.
  c.stamp(28, 20, [
    "....bbbb..",
    "..bbb..bb.",
    ".b........",
    ".........k",
    "...rrr..kk",
    "...kkkkkk.",
    ".kkkkkkkk.",
    "..wdpdwkr.",
    "..wipiwr..",
    "...lLlr...",
    "...rrr....",
  ], key);
  c.stamp(21, 23, [
    ".bbb..",
    "b..bb.",
    "......",
    "..kkkr",
    ".kkkkk",
    "..dpdk",
    "..ipiw",
    "..Llr.",
    "..rr..",
  ], key);
  c.fill("34,32 38,31.6 38,34 35,34.6", key.c, head);
  c.stamp(23, 30, ["..q", "..q", ".hq", "hhq", "rqr"], key);
  // A hair-thin moustache, curled, over a lopsided grin.
  c.stamp(23, 35, [
    "..........b",
    "b.bbb.bb.bb",
    "bbb..b.bbb.",
    ".mmmmmmmm..",
    "..mtttttm..",
    "...mmmm....",
    "....q......",
  ], key);

  const ear = c.fill("41,26 44,24 46,26 45,31 42,33.6", skin[3]);
  c.edge(ear, skin[1]);
  c.stamp(43, 27, ["q.", ".r", "r.", "q."], key);
  c.stamp(43, 33, ["g", "y"], { g: brass[3], y: brass[5] });

  // Hair combed flat to a gleam, one lock let fall on purpose; the tail over the near shoulder.
  c.rim(locks(c, hair, [
    { through: "47,30 52,37 52,46 48,58", wide: 8, root: 0.5, tone: 1, seam: 0 },
    { through: "46,30 50,36 50,46 46,56", wide: 7, root: 0.5, tone: 2, seam: 0, shine: [0.3, 0.5] },
    { through: "47,30 53,37 55,47 53,61", wide: 6, root: 0.5, tone: 2, seam: 1, shine: [0.35, 0.55] },
  ]), hair[0]);
  const cap = c.fill("20.6,23 19.8,17.4 22,12.6 26.4,9.6 32,8.2 38,8.4 43.4,10.8 47,15 48.4,21 48,28 46.6,32 44,31 43.6,25 41.4,23 40,18 34,15.4 27,16.4 23,20", hair[2]);
  const comb = locks(c, hair, [
    { through: "40,22 44,23 47.6,31", wide: 5, tone: 2, seam: 1 },
    { through: "38,16 44,18.6 48,29", wide: 5, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "30,14 40,13.4 47,24", wide: 5.6, tone: 2, seam: 1, shine: [0.3, 0.6, 4] },
    { through: "24,15 34,9.8 43,14 47.6,23", wide: 5.6, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "22,20 23,14 29,10 37,9.6", wide: 4.6, tone: 2, seam: 1, shine: [0.3, 0.6] },
  ], cap);
  softenSeams(c, hair, comb);
  c.rim(comb, hair[0]);
  c.rim(locks(c, hair, [{ through: "28,14 25,16 24.6,20 26.4,22.4", wide: 2.6, tone: 3, seam: 1 }]), hair[1]);
  const tie = c.fill("44,29 49,29 50,33 46,34", chalk[4]);
  c.fill("47,29 49,29 50,33 48,33.4", chalk[2], tie);
  c.edge(tie, chalk[0]);
  return c;
}
