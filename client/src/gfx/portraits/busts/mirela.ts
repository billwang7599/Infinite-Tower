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
    rows: `23-41 23-41 23-41 23-41 23-41 23-41 23-41 23-41 23-41 23-41 23-41 23-41 22-41 22-41 22-41 23-41 23-41 23-41 24-41 24-41
      24-40 24-40 24-39 25-39 25-38 26-37 26-36 27-35 28-34 29-33`,
  },
  chinTo: 33,
  neck: "31.4,36 32.6,43 32.4,50 30,56 34,62 42,60 47,53 42,48.6 40.6,42 41,33 37,32",
  shade: "29,34 31.6,46 30,60 33.4,60 34,48.6 37.6,43.6 41.6,38 42,30",
};

export function mirela(): Canvas {
  const c = new Canvas(72, 72);
  c.rim(locks(c, hair, [
    { through: "45.4,16 47.6,26 48,46", wide: 8.6, root: 0.9, tone: 1, seam: 0 },
    { through: "44,24 47,38 47,52", wide: 9, root: 0.9, tone: 1, seam: 0 },
    { through: "23.4,20 22.4,34 22,46 18,60", wide: 6, root: 0.9, tone: 1, seam: 0 },
  ]), hair[0]);

  // Narrow sloping shoulders in a slate robe.
  const robe = c.fill("28,51 20,55 14,61 11,72! 62,72! 61,63 55,56 46,51", slate[3]);
  c.fill("14,62 19,57 20,72! 11,72!", slate[2], robe);
  c.fill("24,58 28,60 29,72! 23,72!", slate[2], robe);
  c.fill("46,62 51,60 52,72! 45,72!", slate[2], robe);
  c.line("52,60 53,66 52,72", slate[1], robe);
  c.fill("55,59 58,62 59,68 56,65", slate[4], robe);
  c.edge(robe, slate[0]);

  const neck = drawTiltedNeck(c, mirelaHead);
  c.line("35,57 39,54 43,53", skin[2], neck);
  // A soft shawl collar edged in violet over a linen shift.
  const shift = c.fill("30,56 35,60 43,57 40,64 34,66 30,62", linen[4]);
  c.fill("30,56 34,60 36,64 32,65", linen[2], shift);
  c.edge(shift, linen[1]);
  const right = c.fill("33,68 38,62 43,56 45,48 50,49 53,55 48,63 39,72! 33,72!", slate[4]);
  c.fill("36,70 45,62 51,53 53,56 48,63 39,72! 35,72!", slate[2], right);
  c.edge(right, slate[0]);
  c.line("33,69 38,62.6 43,56.6 45,49", violet[4], right);
  const left = c.fill("28,50 30,57 34,64 34,72! 29,68 24,59 25,52", slate[3]);
  c.fill("24,57 28,62 33,70 28,67", slate[2], left);
  c.edge(left, slate[0]);
  c.line("28,51 30,58 34,65", violet[3], left);
  // The belt across her chest, a tincture in each loop: red for wounds, green for tired legs.
  const belt = c.fill("13,59 17,57 31,69 34,72! 25,72!", apron[3]);
  c.edge(belt, apron[0]);

  const head = drawTiltedFace(c, mirelaHead, "20,12 46,12 44,30 40.6,28 38.6,23 34,20.6 28,21 24,24 21,28");
  c.fill("41,31 41,36 37,40 35,40 38,36", skin[2], head);
  c.edge(head, skin[1], "right");

  const key = {
    k: "#1d1220", K: "#6d3f58", w: "#ffffff", s: "#cabfdc", p: iris[0], d: iris[1], i: iris[2], l: iris[3], L: iris[4], r: skin[1], q: skin[2], h: skin[4], o: mirelaHead.line,
    b: "#3b2c3a", m: "#7c2740", t: "#c14f63", c: "#f3b6a4",
  };
  // Drowsy eyes under high thin brows, a tired fold beneath.
  c.stamp(28, 20, [
    "..........",
    "..........",
    "..bbbbbb..",
    ".b.....bb.",
    "...rrrrr..",
    "..rqqqqqr.",
    ".kkkkkkkkk",
    "..kKkkkKk.",
    "..widpiw.r",
    "...lLlrr..",
    "....rr....",
    "...qqqq...",
  ], key);
  c.stamp(21, 22, [
    "......",
    ".bbb..",
    "....b.",
    "..rrr.",
    ".rqqq.",
    ".kkkkk",
    ".kkkKk",
    "..dpiw",
    "..lLr.",
    "...r..",
    "..qq..",
  ], key);
  // A long nose, a mole, and a slow crooked smile.
  c.stamp(23, 30, ["..q.", ".hq.", ".hq.", ".hq.", "ohqq", "ohqr", ".oo."], key);
  c.dot(34, 36, "#5b2a2c");
  c.stamp(27, 38, [".......m", "mmmmmmm.", ".tttt...", "..qq...."], key);

  // Hair: parted on the far side, sweeping loose over the ear and into the braid.
  const before = c.pixels.slice();
  const cap = c.fill("21.4,28 19.6,20 21.2,14.4 25.4,10.4 31,8 37,7.4 43,9 47.4,12.6 49.6,18.4 49.6,32 47.6,42 43,38 41.4,29 38.6,22.6 33.6,19.4 28,19.4 24,23", hair[2]);
  const top = locks(c, hair, [
    { through: "40,10.4 46,17 46.6,30 47.6,46", wide: 7.4, tone: 2, seam: 0, shine: [0.22, 0.36] },
    { through: "34,10 43,15 46,27 45,44", wide: 8, tone: 2, seam: 0, shine: [0.22, 0.4, 4] },
    { through: "28,11 38,14.6 43,24 42,38", wide: 7.6, tone: 2, seam: 0, shine: [0.3, 0.48, 4] },
    { through: "26,12 34,15.6 40,23 41,32", wide: 6, tone: 2, seam: 1 },
    { through: "28,10.6 23,15 21.6,26 22.4,38 18.6,54", wide: 5.2, tone: 2, seam: 0, shine: [0.24, 0.36] },
    { through: "28,10 25,14 23,20 22,29", wide: 4, tone: 2, seam: 1 },
  ], cap);
  softenSeams(c, hair, top);
  trimToDome(c, hair, top, cap, before);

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
  for (const [x, y, glass] of [[14, 58, "red"], [20, 62, "green"], [26, 66, "red"]] as const) {
    const [deep, base, light] = glass === "red" ? ["#6b1420", "#b52a37", "#f08a7e"] : ["#1c4a2e", "#3a8a50", "#a3dc9a"];
    c.stamp(x, y, [".cc..", ".CC..", "kwwk.", "kLbdk", "kLbdk", "kbbdk", ".kkk."], { c: brass[4], C: brass[2], k: "#1a1620", w: "#c9d3dc", L: light, b: base, d: deep });
  }
  return c;
}
