/**
 * Tobin, hunter of the Waking Hollow: forty winters outdoors, dark and rangy-faced on big shoulders, rust-red hair
 * raked back and a short thick beard, narrow gold eyes, arrows at his back and a boar's tusk at his throat.
 */
import { Canvas } from "../canvas.js";
import { CLOTH_B, ear } from "../folk-b.js";
import { locks, softenSeams } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { ACCENTS, CLOTH, ELDER, EYES, PLAYER_HAIRS, SKIN } from "../ramps.js";

const { oxblood } = CLOTH, { hide } = CLOTH_B, { fur, cream } = ELDER, { gold, white } = ACCENTS;
const hair = PLAYER_HAIRS.red, skin = SKIN.dark, iris = EYES.gold;

/** High in the cheekbone, then a long square jaw under the beard. */
export const tobinHead: TiltedHead = {
  skin, line: "#4a1f17",
  face: {
    top: 14,
    rows: `22-45 22-45 22-45 22-45 22-45 22-45 22-45 22-45 21-45 21-45 22-45 22-45 21-45 20-45 20-45 20-45 21-45 22-44 22-44 22-44 22-43 22-43
      22-42 22-42 22-41 23-41 23-40 24-39 25-38 26-37 28-35`,
  },
  chinTo: 35,
  neck: "31,38 32,46 30,58 46,58 51,48 47,42 46.4,34 38,32",
  shade: "29,36 31,47 30,58 33,58 35,50 40,47 45,42 48,36 47,30",
};

export function tobin(): Canvas {
  const c = new Canvas(72, 72);

  // Arrows over the near shoulder.
  for (const [x, y, f] of [[56, 33, white], [61, 36, gold], [65, 40, white]] as const) {
    c.line(`${x + 1},${y + 6} ${x - 5},${y + 24}`, hide[1]);
    c.line(`${x + 2},${y + 6} ${x - 4},${y + 24}`, hide[4]);
    const vane = c.fill(`${x + 1},${y - 3}! ${x + 4.6},${y - 1.4}! ${x + 3},${y + 8}! ${x - 1},${y + 7}!`, f[3]);
    c.edge(vane, f[0]);
    c.line(`${x + 2.6},${y - 1} ${x + 1},${y + 7}`, f[1], vane);
  }
  const quiver = c.fill("51,50! 56,44! 67,48! 70,54! 64,62! 52,58!", hide[2]);
  c.edge(quiver, hide[0]);
  c.line("56,46 66,49.6", hide[4], quiver);

  // A wool shirt and a hard leather jerkin over it.
  const far = c.fill("27,49 16,51.6 8,56 4,63 2,72! 24,72! 25,60", oxblood[2]);
  c.fill("16,54 10,58 6,65 5,72! 11,72! 12,64 19,57", oxblood[3], far);
  c.line("20,59 16,65 15,72", oxblood[1], far);
  c.edge(far, oxblood[0]);
  const chest = c.fill("27,50 20,54 18,62 18,72! 58,72! 60,61 56,53 47,49", hide[3]);
  c.fill("18,72! 18,62 22,55 26,62 27,72!", hide[2], chest);
  c.fill("48,57 58,55 60,72! 46,72! 50,64", hide[2], chest);
  c.fill("30,64 38,63 40,68 31,69", hide[4], chest);
  c.edge(chest, hide[0]);
  c.line("35,58 34,65 34.6,72", hide[0], chest);
  for (const y of [63, 67, 71]) c.stamp(32, y, ["g...g", ".ghg."], { g: gold[3], h: gold[4] });
  const near = c.fill("48,51 58,51.6 66,56 70,64 71,72! 50,72! 48,62", oxblood[3]);
  c.fill("48,59 53,64 54,72! 50,72!", oxblood[1], near);
  c.fill("53,63 57,67 58,72! 54,72!", oxblood[2], near);
  c.fill("57,54 62,56 66,61 64,64 60,59", oxblood[4], near);
  c.line("69,65 64,68 61,72", oxblood[1], near);
  c.edge(near, oxblood[0]);
  // The quiver's strap, across to the far hip.
  const strap = c.fill("50,49! 55,50.6! 28,72! 21,72!", hide[1]);
  c.edge(strap, hide[0]);
  c.line("51,51.6 25,71.6", hide[3], strap);
  c.stamp(41, 57, [".gg.", "gyyG", "gyyG", ".GG."], { g: gold[3], y: gold[5], G: gold[1] });

  // A collar of fox fur, and the neck in it.
  drawTiltedNeck(c, tobinHead);
  c.line("44,42 42,47 39,52", skin[1]);
  const ruff = c.fill("26,48 30,53 36,56 43,53 49,46 53,47 55,52 50,58 42,62 34,63 26,59 22,53", fur[2]);
  const tufts = locks(c, fur, ([
    ["52,45 57,50 58,56", 6, 2], ["50,47 54,53 52,60", 7, 3], ["47,49 49,56 46,62", 7, 2], ["43,52 44,58 41,64", 7, 3],
    ["26,48 21,52 20,57", 6, 2], ["27,50 24,55 24,61", 6, 3], ["30,52 28,58 29,63", 6, 2], ["38,54 38,60 36,65", 7, 3], ["33,54 32,60 33,65", 6, 3],
  ] as const).map(([through, wide, tone]) => ({ through, wide, tone, seam: 1, root: 0.9, shine: [0.3, 0.6] as const })), ruff);
  c.rim(tufts, fur[0]);

  const face = drawTiltedFace(c, tobinHead, "20,13 48,13 48,25 44,24 42,19 36,17 28,17 22,20");
  const key = {
    k: "#1c0b0b", w: "#f6e6cf", s: "#b79c8b", p: iris[0], d: iris[1], i: iris[3], l: iris[4],
    r: skin[1], q: skin[2], h: skin[4], H: skin[5], b: hair[1], B: hair[3], g: hair[2], m: "#3c1512",
  };
  c.stamp(27, 17, ["..hhhhh..", ".hhhhhhh.", "...hhh..."], key);
  c.line("27,20 32,19.4 37,20", skin[2], face);
  // Brows low and slanting in; eyes long and narrow against the light.
  c.stamp(29, 22, [
    ".......BBB.",
    "...BBBBBBBB",
    "BBBBBBBgg.b",
    "BBBgg......",
    ".rrrrrrrr..",
    ".kkkkkkkkk.",
    "..wwdidwkkk",
    "...sdldr..r",
    "....rrrr...",
    "..q....qq..",
  ], key);
  c.stamp(20, 23, [
    "..BB....",
    ".BBBBB..",
    "..gBBBB.",
    "....gBB.",
    "..rrrr..",
    ".kkkkkk.",
    "..wdidk.",
    "..sdlr..",
    "...rrr..",
  ], key);
  c.stamp(40, 28, ["r.r", ".r."], key);
  // Long straight nose with a hard ridge.
  c.stamp(23, 30, [
    "...hr.",
    "...hr.",
    "..hhr.",
    "..hhr.",
    ".hhhqr",
    ".Hhhhr",
    ".rmqmr",
  ], key);
  // Cheekbone, and two pale old claw marks under it.
  c.stamp(35, 32, ["..hhhh", ".hhhh.", "..h..."], key);
  for (const y of [32, 35]) c.line(`37,${y + 2} 42,${y}`, "#c08a70", face);

  // The beard: cropped close to the jaw, thick at the chin.
  const beard = c.fill("46,28 46.4,36 44,42 40,46.6 34,49 28,48.4 23.6,44.6 21.4,39 22.4,37 27,38 33,37.4 38,38.6 42.6,34 43.6,28", hair[2]);
  const curls = locks(c, hair, [
    { through: "44.6,30 45,38 40.6,45", wide: 5, tone: 2, seam: 1 },
    { through: "41,36 42,42 37,48", wide: 5.4, tone: 2, seam: 1, shine: [0.3, 0.55] },
    { through: "23.6,38 22.8,42 26.4,47", wide: 4.4, tone: 3, seam: 1 },
    { through: "37,39 38,44 33.6,49", wide: 5, tone: 3, seam: 1, shine: [0.35, 0.65] },
    { through: "27,42 26.6,45 29,48.6", wide: 4.4, tone: 3, seam: 1, shine: [0.35, 0.65] },
    { through: "32.6,42.6 33,46 31,49.4", wide: 5, tone: 3, seam: 1, shine: [0.3, 0.6] },
  ], beard);
  softenSeams(c, hair, curls);
  c.edge(curls, hair[0], "down");
  c.edge(curls, hair[0], "left");
  c.stamp(25, 40, ["mmmmmmmm", ".gqqqqg."], key);
  c.stamp(23, 37, ["..BBB.BBBB...", ".BBBBBBBBBBB.", "BB..ggggg..BB"], key);

  ear(c, skin, "45,25 48.4,23.4 50.4,26 49.6,31 46.6,35 44.8,33.6", [[46, 27], [47, 26], [48, 26], [47, 30], [46, 31]]);
  c.stamp(48, 33, ["yy", "Gy", "gG"], { y: gold[4], g: gold[2], G: gold[1] });

  // Hair raked back off the brow, short at the sides.
  const cap = c.fill("22,19! 21.4,15 24,11 29,8.2 36,7 43,8 48.4,11.4 51,17 50.6,24 48,24 46.6,30 44.4,29 44,22 41,17.6 35,15 28,15.4", hair[2]);
  const crop = locks(c, hair, [
    { through: "45,29 46,22 51,17", wide: 5, tone: 2, seam: 1, shade: "right" },
    { through: "43,21 46,16.6 52,16.4", wide: 5.4, tone: 2, seam: 1, shade: "right", shine: [0.3, 0.55, 3] },
    { through: "40,18 43.6,12.4 51.4,12.6", wide: 6, tone: 3, seam: 1, shade: "right", shine: [0.25, 0.5] },
    { through: "35,16 37.6,10 47,8.8", wide: 6.4, tone: 3, seam: 1, shade: "right", shine: [0.25, 0.55] },
    { through: "30,16 31,9.6 40,6.4", wide: 6.4, tone: 3, seam: 1, shade: "right", shine: [0.25, 0.55] },
    { through: "25,17 25,11.6 33,7.4", wide: 5.6, tone: 3, seam: 1, shade: "right", shine: [0.3, 0.6] },
  ], cap);
  softenSeams(c, hair, crop);
  c.rim(crop, hair[0]);
  // The tusk on its cord.
  c.line("29,59 32,63 35,64", hide[0]);
  c.stamp(30, 63, ["gGg.", "wWwo", "owWo", ".owo", "..o."], { g: gold[3], G: gold[1], w: cream[4], W: "#ffffff", o: cream[1] });
  return c;
}
