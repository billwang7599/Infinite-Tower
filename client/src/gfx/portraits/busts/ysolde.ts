/** Ysolde Thatcher of the Collegium of Thresholds: sixty, exact and unhurried, a silver bob cut like stone, a sigil on her breast. */
import { Canvas } from "../canvas.js";
import { trimToDome } from "../folk-a.js";
import { locks, softenSeams } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { ACCENTS, CLOTH, ELDER, EYES, METAL, SKIN } from "../ramps.js";

const { slate } = CLOTH, { brass } = METAL, violet = ACCENTS.violet;
const hair = ELDER.hoar, skin = SKIN.porcelain, iris = EYES.violet;

/** All bone: a high cheek, a long hollow under it, a small hard chin. */
export const ysoldeHead: TiltedHead = {
  skin, line: "#96485a",
  face: {
    top: 14,
    rows: `22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 21-42 21-42 21-42 22-42 22-42 23-42 23-42
      23-41 23-41 24-40 24-39 25-39 25-38 26-37 27-36 27-35 28-34 29-33`,
  },
  chinTo: 33,
  neck: "32,36 33,43 32.4,50 32,58 41,58 43,50 41.6,42 42,33 38,32",
  shade: "29,34 32,46 31,60 34,60 34.6,48.6 38,43.6 42.4,37.4 43,30",
};

export function ysolde(): Canvas {
  const c = new Canvas(72, 72);
  c.rim(locks(c, hair, [
    { through: "46,16 48.8,26 46.8,44", wide: 9, root: 0.9, belly: 0.6, tone: 1, seam: 0 },
    { through: "43,24 46,34 44,43", wide: 9, root: 0.9, belly: 0.6, tone: 1, seam: 0 },
  ]), hair[0]);

  // A scholar's robe, straight-shouldered, its yoke cut in runes.
  const robe = c.fill("27,52 17,55 12,60 10,72! 62,72! 61,60 55,54 46,51", slate[3]);
  c.fill("12,60 17,57 18,72! 10,72!", slate[2], robe);
  c.fill("50,62 61,60 62,72! 51,72!", slate[2], robe);
  c.line("52,64 50,72", slate[1], robe);
  c.line("21,63 20,72", slate[1], robe);
  c.edge(robe, slate[0]);
  const yoke = c.fill("27,50 18,54 12,60 20,66 32,69 46,67 58,62 61,59 54,53 46,50", slate[1]);
  c.edge(yoke, slate[0]);
  c.line("13,61 21,65 32,67.6 46,65.6 59,60.6", violet[3], yoke);
  for (const [x, y, rune] of [
    [18, 58, ["v.v", ".v.", "v.."]], [23, 61, ["vv.", ".v.", ".vv"]], [42, 61, [".vv", "v..", "vv."]], [48, 59, ["v.v", "vv.", "v.."]], [54, 56, [".v.", "v.v", ".v."]],
  ] as const) c.stamp(x, y, rune, { v: violet[4] });

  drawTiltedNeck(c, ysoldeHead);
  c.line("38,46 38,54", skin[2]);
  // The high collar, open a finger's width at the throat.
  const back = c.fill("41,43 45,39.6 48,43 47,53 42,54", slate[1]);
  c.edge(back, slate[0]);
  const right = c.fill("34,61 38,56 42,50 46,40.6 49,42.6 50,52 46,59 38,64", slate[3]);
  c.fill("37,63 44,57 48,48 50,52 46,59 38,64", slate[2], right);
  c.edge(right, slate[0]);
  c.line("34,61 38,56 42.4,50 46,41", violet[4], right);
  const left = c.fill("29,46 31,52 34,61 31,63 26,57 26,49", slate[4]);
  c.fill("26,56 30,59 33,62 31,63", slate[2], left);
  c.edge(left, slate[0]);
  c.line("29,46.6 31.4,53 34,61", violet[3], left);
  // The sigil: a ring of light, the kind she carves into cores.
  c.stamp(29, 60, [
    "..bbbbb..",
    ".bVLLLVb.",
    "bVv.w.vVb",
    "bLv.w.vLb",
    "bLwwWwwLb",
    "bLv.w.vLb",
    "bVv.w.vVb",
    ".bVLLLVb.",
    "..bbbbb..",
  ].map((row) => row.replace(/\./g, "v")).map((row, i) => (i === 0 || i === 8 ? row.replace(/v/g, ".") : i === 1 || i === 7 ? row.replace(/v/g, ".") : row)),
  { b: brass[2], V: violet[3], L: violet[5], v: violet[1], w: violet[4], W: "#ffffff" });

  const head = drawTiltedFace(c, ysoldeHead, "20,12 46,12 44,30 41,27 41,25 34,24 27,24 21,26");
  // The hollow of the cheek, under a bone that catches the light.
  c.fill("42,30 42,36 37,40 34,41 36,37 39,33", skin[2], head);
  c.edge(head, skin[1], "right");

  const key = {
    k: "#211527", K: "#7a5470", w: "#ffffff", s: "#cbc6e2", p: iris[0], d: iris[1], i: iris[2], l: iris[3], L: iris[4], r: skin[1], q: skin[2],
    b: hair[1], m: "#8a4a58", t: "#c98088", h: skin[4], o: ysoldeHead.line,
  };
  // Heavy lids, fine lines at the corner and under the eye.
  c.stamp(29, 23, [
    "..bbbbbb..",
    "..........",
    "...KKKKK..",
    "..qqqqqqK.",
    ".kkkkkkkkk",
    "..wdpdwskr",
    "..wipiwr..",
    "...lLlr.r.",
    "...rrrr...",
    ".q........",
    "..qqqq....",
  ], key);
  c.stamp(21, 24, [
    "..bbb.",
    "......",
    "..KKK.",
    ".qqqqK",
    ".kkkkk",
    "..dpdw",
    "..ipiw",
    "..lLr.",
    "..rrr.",
    "......",
    "..qq..",
  ], key);
  // A narrow, high-bridged nose; a mouth used to waiting; the lines beside it.
  c.stamp(23, 30, [".hq.", ".hq.", ".hq.", "ohhq", "ohqr", ".oo."], key);
  c.line("30,35 31.6,37 32,38.6", skin[2], head);
  c.stamp(26, 39, ["mmmmmm", ".ttt..", "..qq.."], key);

  // The bob: a straight fringe, the sides cut longer to the front in one clean line.
  const before = c.pixels.slice();
  const cap = c.fill("20.4,27 19.4,19.4 21.4,14 25.6,10.2 31.6,8 38,8 44,10 48.6,14 50.6,20 50.4,33 46,44 41,45.4 42.6,36 42,27 41,24.4 33,23.6 24,24.4 23.4,33 22.6,41 20,38", hair[3]);
  const cut = locks(c, hair, [
    { through: "42,10 49,18 49,30 45.6,46", wide: 7.6, root: 0.8, belly: 0.7, tone: 2, seam: 1, shine: [0.24, 0.38] },
    { through: "37,9 45,16 46.4,30 43,47", wide: 9, root: 0.7, belly: 0.7, tone: 3, seam: 1, shine: [0.22, 0.4] },
    { through: "35,9 41,16 42.6,26", wide: 6, root: 0.8, belly: 0.8, tone: 3, seam: 1, shine: [0.4, 0.7] },
    { through: "34,9 37,15 38,26", wide: 6, root: 0.8, belly: 0.8, tone: 3, seam: 2, strands: false, shine: [0.35, 0.65] },
    { through: "32,9 32.6,15 33,26", wide: 6, root: 0.8, belly: 0.8, tone: 3, seam: 1, shine: [0.35, 0.65] },
    { through: "30,9.4 28,15 28,26", wide: 6, root: 0.8, belly: 0.8, tone: 3, seam: 2, strands: false, shine: [0.35, 0.65] },
    { through: "28,10 23,15 20.8,27 21,43", wide: 5, root: 0.8, belly: 0.75, tone: 3, seam: 1, shine: [0.25, 0.4] },
  ], cap);
  softenSeams(c, hair, cut);
  trimToDome(c, hair, cut, cap, before);
  return c;
}
