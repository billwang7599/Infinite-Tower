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
  neck: "31.4,36 32.4,42 32,45 30,52 43,54 47,46 43.4,43 41.8,38.6 42,33 38,32",
  shade: "30,34 31.4,44 30,54 32.6,54 33.4,46 37.4,42.4 42.6,36.8 43.6,30",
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
  const dress = c.fill("28.8,46 20.4,50 14.2,56 11.1,72! 63.1,72! 61,57 53.7,49 45.4,45", cream[2]);
  c.fill("31.9,53 40.2,53 42.3,72! 30.8,72!", cream[3], dress);
  c.edge(dress, cream[0]);
  const neck = drawTiltedNeck(c, sorrelHead);
  c.line("35,51 39.2,48 44.4,47.6", skin[2], neck);
  c.line("38.1,41 36.5,46 35,50", skin[2], neck);
  c.line("40.8,40 40.2,45", skin[2], neck);

  // The shawl: crossed over at the breast, knitted, its hem white.
  const far = c.fill("28.8,46 19.4,49 11.1,54 6.9,60 4.8,72! 29.8,72! 35,62 32.9,54", moss[2]);
  c.fill("20.4,51 13.2,56 9,63 9,72! 15.2,72! 16.3,61 22.5,55", moss[3], far);
  for (const p of ["23.6,52 18.4,59 17.3,72", "27.7,53 24.6,60 23.6,72"]) c.line(p, moss[1], far);
  c.edge(far, moss[0]);
  c.line("29.4,47 32.9,53 35,61", white[2], far);
  c.line("28.3,47 31.9,53 34,61", white[4], far);
  const near = c.fill("44.4,44 53.7,47 62,52 67.2,60 68.3,72! 27.7,72! 32.9,62 41.2,56 44.4,50", moss[3]);
  c.fill("27.7,72! 34,62 42.3,57 47.5,51 50.6,55 44.4,63 41.2,72!", moss[2], near);
  c.fill("52.7,50 58.9,54 62,59 56.8,57", moss[4], near);
  for (const p of ["49.6,52 47.5,59 41.2,64 38.1,72", "55.8,57 53.7,62 48.5,72", "62,60 62,64 60,72"]) c.line(p, moss[1], near);
  c.edge(near, moss[0]);
  c.line("45,44.6 43.3,50 39.8,56 31.9,62 28.3,67", white[4], near);
  c.line("46,45.6 44.4,51 40.6,57 32.9,63 29.8,67", white[2], near);
  c.dot(36, 59, white[2]);
  c.dot(34, 53, cream[3]);
  // A bundle of cut herbs, tied at her breast.
  const bunch = c.fill("43.3,51 45.4,46 49.6,45 52.7,42.6 56.8,45 61,47 61,52 55.8,56 53.6,60 53,62 50,62 49.1,60 46.4,56", fern[1]);
  c.edge(bunch, moss[0]);
  for (const p of ["50.6,64 50.6,56 46.4,49", "51.6,64 51.6,53 52.7,46", "52.7,64 53.7,56 57.9,49"]) c.line(p, fern[3], bunch);
  for (const [x, y] of [[44, 49], [47, 52], [51, 49], [54, 51], [57, 52], [49, 47]] as const) c.stamp(x, y, ["a.b", ".ab", "bb."], { a: fern[5], b: fern[4] });
  for (const [x, y] of [[45, 47], [52, 44], [57, 47], [55, 49]] as const) c.stamp(x, y, ["ww", "ws"], { w: "#f3e7a8", s: "#c9a94f" });
  c.stamp(49, 61, ["eaeae", "eaeae", "eaeae", "a.a.a"], { a: fern[4], e: fern[1] });
  c.stamp(49, 58, ["hHHHhh", "hhhhhd", "dddddd"], { h: hide[4], H: hide[5], d: hide[1] });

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
