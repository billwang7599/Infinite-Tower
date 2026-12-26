/** Ysolde Thatcher of the Collegium of Thresholds: sixty, exact and unhurried, a silver bob cut like stone, a sigil on her breast. */
import { Canvas } from "../canvas.js";
import { trimToDome } from "../folk-a.js";
import { locks, softenSeams } from "../hair.js";
import { drawTiltedNeck, type TiltedHead } from "../head.js";
import { drawPlainFeatures, drawPlainHead, shadeBrow } from "../plain-face.js";
import { ACCENTS, CLOTH, ELDER, EYES, METAL, SKIN } from "../ramps.js";

const { slate } = CLOTH, { brass } = METAL, violet = ACCENTS.violet;
const hair = ELDER.hoar, skin = SKIN.porcelain, iris = EYES.violet;

/** The narrowest: a high cheek and a small chin. */
export const ysoldeHead: TiltedHead = {
  skin, line: "#96485a",
  face: {
    top: 18,
    rows: `22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-41
      22-40 23-39 24-38 25-37 26-36 27-35 29-33`,
  },
  chinTo: 33,
  neck: "32,36 33.4,43 33,48 32,56 42,56 44,48 42.4,42 42.4,33 38,32",
  shade: "29,34 32,45 31,57 34.6,57 35.4,47 38.6,43 43,37 43.4,30",
};

export function ysolde(): Canvas {
  const c = new Canvas(72, 72);
  c.rim(locks(c, hair, [
    { through: "46,16 48.8,26 46.8,44", wide: 9, root: 0.9, belly: 0.6, tone: 1, seam: 0 },
    { through: "43,24 46,34 44,43", wide: 9, root: 0.9, belly: 0.6, tone: 1, seam: 0 },
  ]), hair[0]);

  // A scholar's robe, straight-shouldered, its yoke cut in runes.
  const robe = c.fill("27,49 16,51 9,56 7,64 6,72! 64,72! 63,61 59.6,54 54,50 46,48", slate[3]);
  c.fill("8,58 14,56 15,72! 6,72!", slate[2], robe);
  c.fill("53,60 64,58 65,72! 54,72!", slate[2], robe);
  c.line("55,63 53,72", slate[1], robe);
  c.line("18,62 17,72", slate[1], robe);
  c.edge(robe, slate[0]);
  const yoke = c.fill("27,47 17,50.6 9,57 19,63.6 32,66.6 46,64.6 59,60 62.6,58 61,54.6 55,50.4 46,47", slate[1]);
  c.edge(yoke, slate[0]);
  c.line("10,58 19,62 32,65.2 46,63.2 61.6,58.4", violet[3], yoke);
  for (const [x, y, rune] of [
    [14, 55, ["v.v", ".v.", "v.."]], [21, 58, ["vv.", ".v.", ".vv"]], [43, 58, [".vv", "v..", "vv."]], [50, 56, ["v.v", "vv.", "v.."]], [56, 53, [".v.", "v.v", ".v."]],
  ] as const) c.stamp(x, y, rune, { v: violet[4] });

  drawTiltedNeck(c, ysoldeHead);
  // The high collar, open a finger's width at the throat.
  const back = c.fill("41,40 45,36.6 48,40 47,50 42,51", slate[1]);
  c.edge(back, slate[0]);
  const right = c.fill("34,58 38,53 42,47 46,37.6 49,39.6 50,49 46,56 38,61", slate[3]);
  c.fill("37,60 44,54 48,45 50,49 46,56 38,61", slate[2], right);
  c.edge(right, slate[0]);
  c.line("34,58 38,53 42.4,47 46,38", violet[4], right);
  const left = c.fill("29,43 31,49 34,58 31,60 26,54 26,46", slate[4]);
  c.fill("26,53 30,56 33,59 31,60", slate[2], left);
  c.edge(left, slate[0]);
  c.line("29,43.6 31.4,50 34,58", violet[3], left);
  // The sigil: a ring of light, the kind she carves into cores.
  c.stamp(29, 57, [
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

  drawPlainHead(c, ysoldeHead);
  // Old lids over a level look, a short fold under the near eye and one by the mouth; lips used to waiting.
  drawPlainFeatures(c, { eyes: "heavy", iris, skin, lash: "#211527", lashEnd: "#5e3450" });
  c.stamp(33, 33, ["sss.", "....", "....", ".s..", "..s.", "..s."], { s: "#f4cac2" });
  c.stamp(28, 38, ["mtttm", ".qq.."], { m: "#96525e", t: "#d08a8c", q: skin[2] });

  // The bob: parted over the near eye and swept across to the far temple, the sides cut longer to the front in one clean line.
  const before = c.pixels.slice();
  const cap = c.fill("20.4,27 19.4,19.4 21.4,14 25.6,10.2 31.6,8 38,8 44,10 48.6,14 50.6,20 50.4,33 47,43 42.6,44 42,36 41,28 39.6,23 35,22 29,23 25,25 22.4,28 21.8,41 20,38", hair[3]);
  c.fill("22,18 41,18 38,22 30,24.6 23,28", hair[2]);
  const cut = locks(c, hair, [
    { through: "42,10 48,18 48.2,30 45.6,45", wide: 7, root: 0.8, belly: 0.7, tone: 2, seam: 1, shine: [0.24, 0.38] },
    { through: "39.4,9 45.4,16 45.4,29 42.8,46", wide: 9, root: 0.7, belly: 0.7, tone: 3, seam: 1, strands: false, shine: [0.24, 0.42] },
    { through: "28,10 21.6,15 20,27 20.8,43", wide: 5, root: 0.8, belly: 0.7, tone: 3, seam: 1, strands: false, shine: [0.22, 0.38] },
    { through: "40,10 42,16 42,24 40.8,33", wide: 5, root: 0.7, belly: 0.5, tone: 3, seam: 1, strands: false, shine: [0.3, 0.5] },
    { through: "40.6,10 39.6,18 33,23.4 25,28", wide: 8, root: 0.7, belly: 0.5, tone: 3, seam: 1, strands: false, shine: [0.34, 0.56] },
    { through: "39.6,9.6 34,14.6 28,19 22.6,28.6", wide: 8.6, root: 0.7, belly: 0.5, tone: 3, seam: 1, strands: false, shine: [0.36, 0.6] },
    { through: "38,9.4 29,11 23,17 21.4,28", wide: 6.4, root: 0.7, belly: 0.5, tone: 3, seam: 1, strands: false, shine: [0.38, 0.6] },
  ], cap);
  softenSeams(c, hair, cut);
  // Where the near side ends on the cheek, a line of shade.
  for (let y = 27; y < 43; y++) {
    const x = [39, 40, 41, 42].find((at) => cut[y * 72 + at]);
    if (x) c.dot(x, y, hair[2]);
  }
  trimToDome(c, hair, cut, cap, before);
  shadeBrow(c, skin, cut);
  return c;
}
