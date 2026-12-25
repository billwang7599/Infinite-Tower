/** Perrin, the barber: slight, vain and quick to grin, blue hair combed to a shine, comb and scissors in the pocket. */
import { Canvas } from "../canvas.js";
import { FOLK } from "../folk-a.js";
import { locks, softenSeams } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { CLOTH, EYES, METAL, PLAYER_HAIRS, SKIN } from "../ramps.js";

const { moss, chalk } = CLOTH, { brass } = METAL, { apron } = FOLK;
const hair = PLAYER_HAIRS.blue, skin = SKIN.tan, iris = EYES.teal;

/** Short and soft, running to a neat pointed chin. */
export const perrinHead: TiltedHead = {
  skin, line: "#8a3a30",
  face: {
    top: 14,
    rows: `22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 21-42 21-42 21-42 22-42 22-42 22-42 22-42 22-42
      22-41 23-41 23-40 24-39 24-38 25-37 26-36 27-35 29-33`,
  },
  chinTo: 33,
  neck: "31,36 32.4,42 32,54 42,54 43,47 41.6,42 41.6,35 37,32",
  shade: "28,34 31,46 31,56 33.6,56 34,47 37.6,43 42.4,37 43,30",
};

export function perrin(): Canvas {
  const c = new Canvas(72, 72);

  // Narrow shoulders: shirtsleeves and a green waistcoat.
  const sleeve = c.fill("27,47 18,50 13,56 11,72! 27,72! 28,54", chalk[3]);
  c.fill("21,54 25,54 25,72! 19,72!", chalk[2], sleeve);
  c.line("16,57 15,63 16,72", chalk[2], sleeve);
  c.edge(sleeve, chalk[0]);
  const vest = c.fill("26,48 21,53 20,72! 53,72! 53,53 46,47", moss[3]);
  c.fill("20,54 25,50 26,72! 20,72!", moss[2], vest);
  c.fill("44,56 53,53 53,72! 45,72!", moss[2], vest);
  c.line("35,60 34,72", moss[1], vest);
  c.edge(vest, moss[0]);
  for (const y of [61, 67]) c.stamp(31, y, ["yg", "gG"], { y: brass[4], g: brass[3], G: brass[1] });
  const near = c.fill("47,47 55,48 61,53 64,61 64,72! 49,72! 47,58", chalk[4]);
  c.fill("47,56 51,59 53,72! 49,72!", chalk[2], near);
  c.fill("60,56 65,62 64,72! 59,72!", chalk[3], near);
  c.line("57,58 58,63 57,72", chalk[2], near);
  c.edge(near, chalk[0]);

  drawTiltedNeck(c, perrinHead);
  // A stiff white collar, and a green neckcloth wound inside it.
  const back = c.fill("40,42 44,39 47,42 47,49 41,50", chalk[2]);
  c.edge(back, chalk[0]);
  const cloth = c.fill("30,45 35,48.6 42,44 43,52 41,56 36,62 32,61 29,56", moss[4]);
  c.fill("35,53 42,48 41,56 36,62 34,60", moss[2], cloth);
  c.line("30.6,49 34,52 41,48", moss[2], cloth);
  c.edge(cloth, moss[0]);
  const right = c.fill("33,56 38,52 43,47 46,40 49,43 48.6,49 43,53.6 37,57", chalk[4]);
  c.fill("36,56 42,52 48,45 48.6,49 43,53.6 37,57", chalk[2], right);
  c.edge(right, chalk[0]);
  const left = c.fill("29,44 31,49 33,56 29,58 25,52 26,46", chalk[4]);
  c.fill("25,52 28,54 31,57 29,58", chalk[2], left);
  c.edge(left, chalk[0]);

  // His comb, standing in the waistcoat's pocket.
  c.stamp(40, 53, [
    "kkkkkkk",
    "kLLLLLk",
    "kLlkkkk",
    "kLLLLLk",
    "kLlkkkk",
    "kLLLLLk",
    "kLlkkkk",
    "kLLLLLk",
    "kLlkkkk",
    "kLLLLLk",
    "kLlkkkk",
  ], { L: apron[5], l: apron[4], k: moss[0] });
  const pocket = c.fill("37,64.6 49,63 50,72! 38,72!", moss[3]);
  c.edge(pocket, moss[0]);
  c.line("38,65.6 48,64", moss[5], pocket);

  const head = drawTiltedFace(c, perrinHead, "20,12 46,12 43,25 40,20 34,17 27,18 23,23");
  const key = {
    k: "#24141a", w: "#ffffff", s: "#c4d2ca", p: iris[0], d: iris[1], i: iris[2], l: iris[3], L: iris[4], r: skin[1], q: skin[2], h: skin[4],
    b: hair[1], B: hair[2], m: "#7a2c2a", t: "#fffaf0", c: "#e6a184",
  };
  // The cheekbone catches the light; under it the cheek hollows down to the jaw.
  c.fill("42,30 42,35 38,39.6 35,40 38,36.6 40,33", skin[2], head);
  c.edge(head, skin[1], "right");
  c.fill("35,32.6 39,32 39,34 36,34.6", key.c, head);
  // Cat's eyes, lashes flicked up at the corner, one brow higher than the other.
  c.stamp(29, 20, [
    "..bbbbb...",
    ".bb...bb..",
    "..........",
    "..........",
    "...qrrr..k",
    "..kkkkkkkk",
    ".kkkkkkkk.",
    "k.sddwdkr.",
    "..wdpddr..",
    "..wipir...",
    "...lLL....",
    "...rrr....",
  ], key);
  c.stamp(21, 23, [
    "......",
    ".bbbb.",
    "......",
    "..rrr.",
    ".kkkkk",
    "kkkkkk",
    ".sdwdr",
    ".wdpd.",
    ".wlLr.",
    "..rr..",
  ], key);
  c.stamp(24, 31, ["..q", ".hq", ".hq", "hhq", "rqr"], key);
  // A waxed moustache, both ends curled, over a smile that only goes up on one side.
  c.stamp(23, 35, [
    "b.........b.",
    "b..bb.bb..bb",
    ".bbbb.bbbbb.",
    "............",
    "...m....m...",
    "....mmmm....",
    ".....qq.....",
  ], key);

  const ear = c.fill("42,26 45,24 47,26 46,31 43,33.6", skin[3]);
  c.edge(ear, skin[1]);
  c.stamp(44, 27, ["q.", ".r", "r.", "q."], key);
  c.stamp(44, 33, ["g", "y"], { g: brass[3], y: brass[5] });

  // Hair combed flat to a gleam, one lock let fall on purpose; the tail over the near shoulder.
  c.rim(locks(c, hair, [
    { through: "47,30 52,37 52,46 48,58", wide: 8, root: 0.5, tone: 1, seam: 0 },
    { through: "46,30 50.6,36 51.4,45 49.4,54", wide: 7, root: 0.5, tone: 2, seam: 0, shine: [0.3, 0.5] },
    { through: "47,30 53,37 55,47 53,61", wide: 6, root: 0.5, tone: 2, seam: 1, shine: [0.35, 0.55] },
  ]), hair[0]);
  const cap = c.fill("20.6,23 19.8,17.4 22,12.6 26.4,9.6 32,8.2 38,8.4 43.4,10.8 47,15 48.8,21 48.6,28 47.6,32 46,30 45.4,25 42.6,23.4 40.8,19.4 34.6,16.6 27.4,17.4 23,20.6", hair[2]);
  const comb = locks(c, hair, [
    { through: "41.6,21.6 45.6,23 48,31", wide: 4, tone: 2, seam: 1 },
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
