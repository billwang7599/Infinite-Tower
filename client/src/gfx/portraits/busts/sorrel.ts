/**
 * Sorrel, who gathers by the lake: sixty and slight, a silver bob gone wispy, round teal eyes creased with looking
 * closely at small things, a sprig of white bells behind her ear, a moss shawl with a white hem.
 */
import { Canvas } from "../canvas.js";
import { CLOTH_B, ear } from "../folk-b.js";
import { locks, locksOnSkull } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { ACCENTS, ELDER, EYES, SKIN } from "../ramps.js";

const { moss, hide } = CLOTH_B, { white } = ACCENTS, { cream, fern } = ELDER;
const hair = ELDER.hoar, skin = SKIN.tan, iris = EYES.teal;

/** Narrow, the cheek fallen in a little under the bone, a small round chin. */
export const sorrelHead: TiltedHead = {
  skin, line: "#8a3f30",
  face: {
    top: 17,
    rows: `22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 21-42 21-42 21-42 21-42 21-42 21-42 22-42 22-42 23-41 23-41 23-40 23-39
      24-38 24-37 25-36 26-35 28-33`,
  },
  chinTo: 33,
  neck: "32,36 33,43 32.6,48 30,56 43,58 46.6,50 42.6,46 41,40 41.6,33 38,32",
  shade: "30,34 32,46 30,58 33,58 34,47.6 37.4,43 42,36.8 43,30",
};

export function sorrel(): Canvas {
  const c = new Canvas(72, 72);
  // No gap between the neck and the hair behind it.
  c.fill("40,24! 45,24! 45,43! 40,43!", hair[1]);

  // The bob behind the neck.
  c.rim(locks(c, hair, [
    { through: "45,18 50,29 47,43", wide: 10, root: 0.9, tone: 1, seam: 0 },
    { through: "42,26 44,34 43,45", wide: 7, root: 0.9, tone: 1, seam: 0 },
    { through: "22,22 20.6,32 22,42", wide: 6, root: 0.9, tone: 1, seam: 0 },
  ]), hair[0]);

  // A plain dress, small-shouldered.
  const dress = c.fill("29,50 21,54 15,60 12,72! 62,72! 60,61 53,53 45,49", cream[2]);
  c.fill("32,57 40,57 42,72! 31,72!", cream[3], dress);
  c.line("36,60 35,66 36,72", cream[1], dress);
  c.edge(dress, cream[0]);
  const neck = drawTiltedNeck(c, sorrelHead);
  c.line("35,55 39,52 44,51.6", skin[2], neck);
  c.line("38,45 36.4,50 35,54", skin[2], neck);
  c.line("40.6,44 40,49", skin[2], neck);

  // The shawl: crossed over at the breast, knitted, its hem white.
  const far = c.fill("29,50 20,53 12,58 8,64 6,72! 30,72! 35,66 33,58", moss[2]);
  c.fill("21,55 14,60 10,67 10,72! 16,72! 17,65 23,59", moss[3], far);
  for (const p of ["24,56 19,63 18,72", "28,57 25,64 24,72"]) c.line(p, moss[1], far);
  c.edge(far, moss[0]);
  c.line("29.6,51 33,57 35,65", white[2], far);
  c.line("28.6,51 32,57 34,65", white[4], far);
  const near = c.fill("44,48 53,51 61,56 66,64 67,72! 28,72! 33,66 41,60 44,54", moss[3]);
  c.fill("28,72! 34,66 42,61 47,55 50,59 44,67 41,72!", moss[2], near);
  c.fill("52,54 58,58 61,63 56,61", moss[4], near);
  for (const p of ["49,56 47,63 41,68 38,72", "55,61 53,66 48,72", "61,64 61,68 59,72"]) c.line(p, moss[1], near);
  c.edge(near, moss[0]);
  c.line("44.6,48.6 43,54 39.6,60 32,66 28.6,71", white[4], near);
  c.line("45.6,49.6 44,55 40.4,61 33,67 30,71", white[2], near);
  // A bundle of cut herbs, tied at her breast.
  const bunch = c.fill("43,55 45,50 49,49 52,46.6 56,49 60,51 60,56 55,60 53,64 54,69 47,69 48.6,64 46,60", fern[1]);
  c.edge(bunch, moss[0]);
  for (const p of ["50,68 50,60 46,53", "51,68 51,57 52,50", "52,68 53,60 57,53"]) c.line(p, fern[3], bunch);
  for (const [x, y] of [[44, 53], [47, 56], [50, 53], [53, 55], [56, 56], [48, 51]] as const) c.stamp(x, y, ["a.b", ".ab", "bb."], { a: fern[5], b: fern[4] });
  for (const [x, y] of [[45, 51], [51, 48], [56, 51], [54, 53]] as const) c.stamp(x, y, ["ww", "ws"], { w: "#f3e7a8", s: "#c9a94f" });
  c.stamp(48, 62, ["hHHHhh", "hhhhhd", "dddddd"], { h: hide[4], H: hide[5], d: hide[1] });

  const face = drawTiltedFace(c, sorrelHead, "20,14 48,14 46,27 42,26 38,22 32,20.6 26,22 20,27");
  const key = {
    k: "#33191a", w: "#fffaf2", s: "#c6ccc4", p: iris[0], d: iris[1], i: iris[2], l: iris[3], L: iris[4],
    r: skin[1], q: skin[2], h: skin[4], H: skin[5], b: hair[2], B: hair[3], m: "#92463c", t: "#c9776a", c: "#e9a88b",
  };
  c.stamp(29, 21, [
    "...BBBBB..",
    ".BBbbbbbB.",
    "..........",
    "...qqqqq..",
    "..rrrrrrr.",
    "..kkkkkk..",
    ".kswddwkk.",
    "..wdpddwk.",
    "..wilLis.r",
    "...lLLr.r.",
    "...qrrq..r",
    "..q....q..",
    "...qqqq...",
  ], key);
  c.stamp(21, 24, [
    "..BBB..",
    ".Bbbb..",
    ".......",
    "..qqq..",
    ".rrrrr.",
    ".kkkkk.",
    ".wddwk.",
    ".wdpd..",
    ".wilLr.",
    "..LLr..",
    "..rrq..",
    "...q...",
    "..qq...",
  ], key);
  // A small nose, thin at the bridge.
  c.stamp(24, 32, ["..q.", "..q.", ".hq.", "hhhq", ".rrq"], key);
  // A dry smile that has worn a line either side.
  c.stamp(26, 38, ["......m", "mttttm.", ".tttt..", "..qq..."], key);
  c.line("30.4,35.4 32.8,37 33.6,39.6", skin[2], face);
  c.stamp(35, 34, [".ccc", "cchc", ".cc."], key);
  c.line("38,37 37,39", skin[2], face);

  const bare = c.pixels.slice();
  ear(c, skin, "42.6,27 45.4,25.4 47,28 46,32 43,34.4", [[44, 28], [44, 29], [45, 31]]);
  const cap = c.fill("21,26 19.4,20 21,14 26,9.6 34,7.6 42,8.6 48,13 50.6,19 50,27 48,34 46.6,29 45,25 42,20 34,17 27,18.4 23.6,22", hair[2]);
  // Parted on the near side and tucked behind the ear; the far side swings loose to the chin.
  locksOnSkull(c, hair, { cap, bare, brow: "39,18 42,20 43.4,26 43,29 23,29 24.4,24 29,20.6 35,18.4", clumps: [
    { through: "44,11.6 51.4,20 50.4,32 45,43", wide: 8.4, root: 0.7, tone: 2, seam: 0, shine: [0.22, 0.36] },
    { through: "41,10 48.6,16 50.4,28 47.6,41", wide: 7, root: 0.7, tone: 3, seam: 1, shine: [0.22, 0.42] },
    { through: "40,10.6 45,15 47.4,22 48.6,33", wide: 5, tone: 3, seam: 1, shine: [0.3, 0.56] },
    { through: "39,10 28,12 20.6,20 22.6,42", wide: 7, root: 0.7, tone: 3, seam: 0, shine: [0.3, 0.46] },
    { through: "39,10.4 31,13 24,19 21.6,33", wide: 6, tone: 3, seam: 1, shine: [0.3, 0.5] },
    { through: "39.4,11 34,14.6 28,18 23.6,26", wide: 5.4, tone: 3, seam: 1, shine: [0.3, 0.6] },
  ] });
  c.line("40.6,14 43.6,18 43.6,23 42.4,27", hair[3]);
  // Bells of the lake's white flower, behind her ear.
  c.line("45,27 48,22 52,19", fern[2]);
  c.stamp(44, 17, [
    "....ab..ww.",
    "...aab.wWWs",
    "ww..ab.wWs.",
    "wWs..b.bs..",
    ".Ws.bb.aab.",
    "..b.b.aabb.",
    "...bwwb....",
    "...bwWs....",
    "....bs.....",
  ], { a: fern[4], b: fern[3], w: white[4], W: "#ffffff", s: white[2] });
  return c;
}
