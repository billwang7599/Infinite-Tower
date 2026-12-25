/**
 * Nim, who picks over the Old Quarry: small, quick and unwashed, a pointed freckled face, slanting teal eyes, a chipped
 * grin, red hair yanked up in a bright rag, a patched moss coat too big for her and a hook of old iron on her back.
 */
import { Canvas } from "../canvas.js";
import { CLOTH_B, ear } from "../folk-b.js";
import { locks, locksOnSkull } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { ACCENTS, CLOTH, ELDER, EYES, PLAYER_HAIRS, SKIN } from "../ramps.js";

const { moss, hide } = CLOTH_B, { cyan } = ACCENTS, { ash } = CLOTH, { cream: rope } = ELDER;
const hair = PLAYER_HAIRS.red, skin = SKIN.light, iris = EYES.teal;

/** Wide at the eyes, running in quick straight cheeks to a sharp little chin. */
export const nimHead: TiltedHead = {
  skin, line: "#a83f45",
  face: {
    top: 17,
    rows: `22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 21-43 21-43 21-43 21-43 22-43 22-43 22-42 22-41 23-40 23-39
      24-38 24-37 25-36 25-35 26-34 27-33 28-31`,
  },
  chinTo: 31,
  neck: "32,36 33,43 32.6,48 31,58 42,58 45.6,50 41.6,45 40.6,39 41,33 38,32",
  shade: "30,34 32,46 31,58 33.6,58 34,47 37,42.6 41.6,36.6 43,30",
};

export function nim(): Canvas {
  const c = new Canvas(72, 72);

  // The hair's tail: a ragged burst from high on the back of the head.
  c.rim(locks(c, hair, [
    { through: "49,12 58,8 66,14", wide: 6, root: 0.6, tone: 2, seam: 0 },
    { through: "49,13 60,14 66,25", wide: 7, root: 0.6, tone: 2, seam: 0, shine: [0.3, 0.55, 3] },
    { through: "49,14 57,20 57,34", wide: 7, root: 0.6, tone: 1, seam: 0 },
    { through: "49,13 59,18 62,33", wide: 7, root: 0.6, tone: 3, seam: 1, shine: [0.3, 0.5] },
    { through: "49,12 57,12 62,20", wide: 4.6, root: 0.6, tone: 3, seam: 1, shine: [0.4, 0.7] },
  ]), hair[0]);

  // The salvage hook over her back.
  const haft = c.fill("60,40! 63,41! 57,60! 54,59!", hide[3]);
  c.edge(haft, hide[0]);
  const hook = c.fill("60,42 59,36 62,31.6 67,32 69.6,36 68.6,41 66.6,40 67,36.6 65,34.6 62.6,36 63.4,42", ash[3]);
  c.edge(hook, ash[0]);
  c.line("61,37 63,33.4 66,33.4", ash[5], hook);

  // A coat cut for someone bigger, its collar stood up.
  const far = c.fill("28,50 20,54 14,59 11,65 10,72! 26,72! 28,60", moss[2]);
  c.fill("20,56 16,61 14,72! 19,72! 20,64 24,58", moss[3], far);
  c.edge(far, moss[0]);
  const chest = c.fill("28,51 23,56 22,64 22,72! 54,72! 55,62 52,54 45,49", ash[2]);
  c.fill("30,58 39,58 40,72! 29,72!", ash[3], chest);
  c.line("34,60 33,66 34,72", ash[1], chest);
  const near = c.fill("45,51 53,53 60,58 63,65 64,72! 38,72! 40,62", moss[3]);
  c.fill("38,72! 40,63 45,58 47,72!", moss[1], near);
  c.fill("47,61 50,66 51,72! 47,72!", moss[2], near);
  c.fill("53,56 58,60 60,65 57,64", moss[4], near);
  c.line("62,66 58,69 56,72", moss[1], near);
  c.edge(near, moss[0]);
  // A patch, big stitches round it.
  const patch = c.fill("50,62! 57,61! 58,68! 51,69!", hide[3]);
  c.edge(patch, hide[1]);
  c.fill("52,64! 55,63.6! 55.4,66! 52.4,66.4!", hide[4], patch);
  for (const [x, y] of [[49, 64], [49, 67], [53, 60], [56, 60], [58, 63], [59, 66], [53, 70], [56, 69]] as const) c.dot(x, y, rope[3]);

  const neck = drawTiltedNeck(c, nimHead);
  c.line("38,43 36.4,49 34.6,53", skin[2], neck);

  // Her bright scarf, wound twice.
  const scarf = c.fill("28,47 31,51.6 36,53 41,50.6 45,45 48.6,46.6 50,52 46,58 39,62 31,61 26,56 25.6,50", cyan[2]);
  c.fill("28,49 32,53.6 37,55 43,51.6 47.6,47 48,50 43,55 37,58 30,56", cyan[3], scarf);
  c.fill("27,55 32,58.6 38,59.6 45,56 44,58 38,61 31,60", cyan[1], scarf);
  c.line("30,53 35,56 41,54 45,50.4", cyan[4], scarf);
  c.edge(scarf, cyan[0]);
  const end = c.fill("33,58! 39,58! 41,67! 38.4,66! 36.6,69! 34.6,66.4! 32,68!", cyan[2]);
  c.fill("34,59! 37,59! 37.6,65! 34.6,65!", cyan[3], end);
  c.edge(end, cyan[0]);

  const face = drawTiltedFace(c, nimHead, "20,14 48,14 47,27 43,26 40,22 33,21.6 26,22.6 20,28");
  const key = {
    k: "#2b1420", w: "#ffffff", s: "#b8d2d6", p: iris[0], d: iris[1], i: iris[2], l: iris[3], L: iris[4],
    r: skin[1], q: skin[2], h: skin[4], b: hair[2], B: hair[3], m: "#7f2a33", f: "#dd9474", o: "#cfa896",
  };
  // Cat's eyes: tilted up and out, the pupil a slit.
  c.stamp(29, 20, [
    "........BB.",
    ".....BBBB..",
    ".BBBBBb....",
    ".Bb........",
    "........kk.",
    "...kkkkkkkk",
    ".kkkkkkkkkr",
    ".kwLdkdLwk.",
    ".rwLikiLs..",
    "..wllklr...",
    "...rLLr....",
  ], key);
  c.stamp(20, 23, [
    ".BB....",
    "..BBBB.",
    "....bB.",
    ".......",
    ".kk....",
    ".kkkkk.",
    "..kkkkk",
    "..Ldkdk",
    "..Likl.",
    "..rlkL.",
    "...rr..",
  ], key);
  // A turned-up nose, freckles across it.
  c.stamp(23, 32, ["...q", "..hq", ".hhq", "..rr"], key);
  for (const [x, y] of [[29, 33], [31, 32], [33, 34], [35, 32], [36, 34], [31, 35], [38, 33], [23, 33], [25, 32]] as const) c.dot(x, y, key.f, face);
  // A lopsided grin with a chipped tooth.
  c.stamp(25, 36, [
    ".........m",
    "m......mmm",
    ".mmmmmmwm.",
    ".mwwkwwm..",
    "..mmmmm...",
    "...qqq....",
  ], key);
  // Quarry dust on her cheek.
  c.stamp(37, 35, [".oo", "ooo", "oo."], key);

  ear(c, skin, "42,26 45.4,24 47.4,26.4 46.6,30.6 43.4,33.4", [[44, 27], [45, 26], [44, 30]]);
  const bare = c.pixels.slice();
  const cap = c.fill("20.8,24 19.4,19 21.4,13.6 26,9.6 34,7.6 42,8.6 48,12 51,18 49.6,24 47,27 44.6,25 42,21 34,19 26,19.6 22.6,24", hair[2]);
  locksOnSkull(c, hair, { cap, bare, clumps: [
    { through: "45,27 47,20 51,14", wide: 5, tone: 2, seam: 1, shade: "right" },
    { through: "42,22 45,17 51,13", wide: 6.4, tone: 3, seam: 1, shade: "right", shine: [0.3, 0.6] },
    { through: "36,18 42,13 51,11.6", wide: 6.4, tone: 3, seam: 1, shade: "right", shine: [0.3, 0.6] },
    // A chopped fringe, every piece its own length.
    { through: "41,12 44,18 43.4,31", wide: 4.4, tone: 3, seam: 0, shine: [0.3, 0.5] },
    { through: "37,11 40.6,16 40,22.4", wide: 5, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "34,10.6 36.4,16 35,24.6", wide: 5, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "31,10.6 31,16 28.4,22.4", wide: 5, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "28,11 25.4,16 25,25.4", wide: 5, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "26,11 21.6,17 21.4,33", wide: 4.6, tone: 3, seam: 0, shine: [0.25, 0.45] },
  ] });
  // The rag that ties it, knotted with its ends up.
  const knot = c.fill("47,9.6 50.6,8 52.6,16 49.4,17.6", cyan[3]);
  c.fill("50,9 51.4,9 53,16 51,17", cyan[1], knot);
  c.edge(knot, cyan[0]);
  const ears = c.fill("48,9.6! 46,4.4! 50,6! 53,3! 53.4,8! 51,10!", cyan[3]);
  c.edge(ears, cyan[0]);
  c.line("49,8 48,6", cyan[4], ears);
  return c;
}
