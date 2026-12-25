/** Mirela, the apothecary: long-faced and drowsy, amused by something, a loose braid and a belt of tinctures. */
import { Canvas } from "../canvas.js";
import { FOLK, trimToDome } from "../folk-a.js";
import { locks, softenSeams } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { ACCENTS, CLOTH, EYES, HAIRS, METAL, SKIN } from "../ramps.js";

const { slate, linen } = CLOTH, { apron } = FOLK, { brass } = METAL, violet = ACCENTS.violet;
const hair = HAIRS.black, skin = SKIN.light, iris = EYES.violet;

/** Long and narrow, the cheek hollow, the chin long. */
export const mirelaHead: TiltedHead = {
  skin, line: "#a0444a",
  face: {
    top: 14,
    rows: `22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 21-42 21-42 21-42 22-42 22-42 22-42 22-42 22-42
      22-41 23-41 23-41 23-40 24-40 25-39 25-38 26-37 27-36 28-35 30-34`,
  },
  chinTo: 34,
  neck: "32,38 33.4,43 32.4,48 30,53 34,59 42,57 47.6,50 43.4,46 42,41 42,34 38,33",
  shade: "30,36 32,46 30,57 33.4,57 35,48 38.6,44 43,38.6 43,30",
};

export function mirela(): Canvas {
  const c = new Canvas(72, 72);
  c.rim(locks(c, hair, [
    { through: "45.4,16 47.6,26 48,46", wide: 8.6, root: 0.9, tone: 1, seam: 0 },
    { through: "44,24 47,38 47,52", wide: 9, root: 0.9, tone: 1, seam: 0 },
    { through: "23.4,20 22.4,34 22,46 18,60", wide: 6, root: 0.9, tone: 1, seam: 0 },
  ]), hair[0]);

  // Narrow sloping shoulders in a slate robe.
  const robe = c.fill("28,47 20,51 14,57 11,72! 62,72! 61,59 55,52 46,47", slate[3]);
  c.fill("14,58 19,53 20,72! 11,72!", slate[2], robe);
  c.fill("24,54 28,56 29,72! 23,72!", slate[2], robe);
  c.fill("46,58 51,56 52,72! 45,72!", slate[2], robe);
  c.line("52,56 53,62 52,72", slate[1], robe);
  c.fill("55,55 58,58 59,64 56,61", slate[4], robe);
  c.edge(robe, slate[0]);

  const neck = drawTiltedNeck(c, mirelaHead);
  c.line("35,53 39,50 43,49", skin[2], neck);
  // A soft shawl collar edged in violet over a linen shift.
  const shift = c.fill("30,52 35,56 43,53 40,60 34,62 30,58", linen[4]);
  c.fill("30,52 34,56 36,60 32,61", linen[2], shift);
  c.edge(shift, linen[1]);
  const right = c.fill("33,64 38,58 43,52 45,44 50,45 53,51 48,59 39,72! 33,72!", slate[4]);
  c.fill("36,66 45,58 51,49 53,52 48,59 39,72! 35,72!", slate[2], right);
  c.edge(right, slate[0]);
  c.line("33,65 38,58.6 43,52.6 45,45", violet[4], right);
  const left = c.fill("28,46 30,53 34,60 34,72! 29,64 24,55 25,48", slate[3]);
  c.fill("24,53 28,58 33,66 28,63", slate[2], left);
  c.edge(left, slate[0]);
  c.line("28,47 30,54 34,61", violet[3], left);
  // The belt across her chest, a tincture in each loop: red for wounds, green for tired legs.
  const belt = c.fill("13,55 17,53 31,65 34,72! 25,72!", apron[3]);
  c.edge(belt, apron[0]);

  const head = drawTiltedFace(c, mirelaHead, "20,12 48,12 46,30 42,30 40,24 35,20.6 29,20.6 25,24 22,29");
  // A long cheek, a little hollow.
  c.fill("42,32 42,38 38,42 35,42 39,37", skin[2], head);
  c.edge(head, skin[1], "right");

  const key = {
    k: "#1d1220", K: "#6d3f58", w: "#ffffff", s: "#cabfdc", p: iris[0], d: iris[1], i: iris[2], l: iris[3], L: iris[4], r: skin[1], q: skin[2], h: skin[4], o: mirelaHead.line,
    b: "#3b2c3a", m: "#7c2740", t: "#c14f63", c: "#f3b6a4",
  };
  // Drowsy eyes: heavy lids drooping at the corner under high thin brows, a tired fold beneath.
  c.stamp(29, 20, [
    "..bbbbb...",
    ".b.....b..",
    "..........",
    "...rrrr...",
    "..KKKKKK..",
    ".KqqqqqKk.",
    ".kkkkkkkkk",
    "kksdwddkkr",
    "..wdpddr..",
    "..wilLir..",
    "...lLL.q..",
    "..q.rr....",
    "...qqqq...",
  ], key);
  c.stamp(21, 23, [
    "..bbb.",
    "......",
    "......",
    "..KKK.",
    ".KqqqK",
    ".kkkkk",
    "kkkkkk",
    ".sdwdr",
    ".wdpi.",
    ".wlLr.",
    "..rr.q",
    "..qqq.",
  ], key);
  // A long nose, a mole, and a slow crooked smile.
  c.stamp(23, 32, ["...q", "..hq", "..hq", ".hhq", ".hhqr", ".rqr."], key);
  c.dot(36, 38, "#5b2a2c");
  c.stamp(27, 40, [".......m", "mmmmmmm.", ".tttt...", "..qq...."], key);

  // Hair: parted on the far side, sweeping loose over the ear and into the braid.
  const before = c.pixels.slice();
  const cap = c.fill("20.6,28 19,20 20.6,14.4 25,10.4 31,8 37.4,7.4 43.6,9 48,12.6 50.4,18.4 50.4,32 48.4,42 44,38 43,29 40.4,22.6 35,19 28.6,19 24.4,23 22.6,29", hair[2]);
  const top = locks(c, hair, [
    { through: "40,10.4 47,17 48,30 48.4,46", wide: 7.4, tone: 2, seam: 0, shine: [0.2, 0.34] },
    { through: "34,10 44,15 47.4,27 46,44", wide: 7.6, tone: 2, seam: 0, shine: [0.24, 0.42, 4] },
    { through: "29,10.6 39,14.4 44.6,24 43.8,39", wide: 7, tone: 2, seam: 0, shine: [0.3, 0.48, 4] },
    { through: "27,12 35,15 41,21.6 43,31", wide: 5, tone: 2, seam: 1, shine: [0.4, 0.56] },
    { through: "28,10.6 21.6,15 20,26 20.6,38 18,54", wide: 4.8, tone: 2, seam: 0, shine: [0.18, 0.3, 4] },
    { through: "28,10 24.4,14 22.6,19 21.6,28", wide: 4, tone: 2, seam: 1, shine: [0.35, 0.6] },
  ], cap);
  c.line("29,9 38,10 44,13.6 47,19", hair[1], top);
  softenSeams(c, hair, top);
  trimToDome(c, hair, top, cap, before);

  // The light across the crown, broken by the strands.
  c.stamp(23, 12, [
    "........a..a............",
    ".....a..ab.aa..a........",
    "...a.ab.ab.ab..ab.a.....",
    "..ab.bb.ab..b..ab.ab....",
    "..ab..b..b.....ab.ab.a..",
    "..a.............b..b.a..",
  ], { a: hair[3], b: hair[4] });

  // The braid, over the near shoulder: strands crossing from either side.
  const strand = (x: number, y: number, side: -1 | 1) => {
    const at = (dx: number, dy: number) => `${x + dx * side},${y + dy}`;
    const leaf = c.fill([at(3.4, -1.6), at(5, 1), at(3.8, 4.4), at(0.4, 7.4), at(-2.4, 8), at(-1.6, 3.4), at(0.6, -0.4)].join(" "), hair[2]);
    c.line([at(3, 0.6), at(2, 3), at(0, 5.4)].join(" "), hair[side < 0 ? 4 : 3], leaf);
    c.edge(leaf, hair[0]);
  };
  for (let i = 0; i < 9; i++) strand(48.6 + 5.4 * Math.sin(i / 5), 39 + i * 3.7, i % 2 ? -1 : 1);
  // Lavender behind the ear.
  c.stamp(43, 18, [
    "....vV..",
    "...vVLv.",
    "..vVLvg.",
    "..VLvg..",
    ".vLvg...",
    "..vg....",
    ".gg.....",
    ".g......",
  ], { v: violet[2], V: violet[3], L: violet[4], g: "#5f7a4e" });

  // The bottles.
  for (const [x, y, glass] of [[14, 54, "red"], [20, 58, "green"], [26, 62, "red"]] as const) {
    const [deep, base, light] = glass === "red" ? ["#6b1420", "#b52a37", "#f08a7e"] : ["#1c4a2e", "#3a8a50", "#a3dc9a"];
    c.stamp(x, y, [".cc..", ".CC..", "kwwk.", "kLbdk", "kLbdk", "kbbdk", ".kkk."], { c: brass[4], C: brass[2], k: "#1a1620", w: "#c9d3dc", L: light, b: base, d: deep });
  }
  return c;
}
