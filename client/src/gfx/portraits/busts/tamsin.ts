/**
 * Tamsin, whose son went into the Mistwood: thin and worn past her years, silver hair in a loose plait she hasn't
 * redone, heavy blue eyes and the long chin she gave her boy, a violet shawl held close over ash.
 */
import { Canvas } from "../canvas.js";
import { ear } from "../folk-b.js";
import { locks, locksOnSkull } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { ACCENTS, CLOTH, EYES, HAIRS, SKIN } from "../ramps.js";

const { ash, plum } = CLOTH, { violet } = ACCENTS;
const hair = HAIRS.silver, skin = SKIN.tan, iris = EYES.blue;

/** Long and hollow: the cheek drawn in below the bone, then a chin that stands out on its own. */
export const tamsinHead: TiltedHead = {
  skin, line: "#8a3f30",
  face: {
    top: 15,
    rows: `22-41 22-41 22-41 22-41 22-41 22-41 22-41 22-41 22-41 22-41 22-41 21-41 21-41 21-41 21-41 22-41 22-41 23-41 23-41 23-40 24-40 24-39 24-39
      24-38 24-37 24-36 24-35 25-34 27-32`,
  },
  chinTo: 33,
  neck: "32,38 33,46 32,58 42,58 45.6,50 42,46 40.6,40 41,34 38,32",
  shade: "30,36 32,48 31,58 34,58 34.6,49 37,45 41.4,38 42,32",
};

export function tamsin(): Canvas {
  const c = new Canvas(72, 72);

  locks(c, hair, [{ through: "42,24 46.4,34 44,46", wide: 9, root: 0.9, tone: 1, seam: 0 }]);

  // Narrow shoulders in an ash dress, buttoned to the throat.
  const dress = c.fill("29,51 22,55 17,61 14,72! 60,72! 58,62 52,55 45,50", ash[2]);
  c.fill("32,57 40,57 42,72! 31,72!", ash[3], dress);
  c.line("34.6,60 34,72", ash[1], dress);
  for (const y of [63, 67, 71]) c.dot(36, y, ash[5], dress);
  c.edge(dress, ash[0]);
  const neck = drawTiltedNeck(c, tamsinHead);
  c.line("38.6,44 36.6,50 35,54", skin[1], neck);
  c.line("41,45 41,50", skin[2], neck);
  const collar = c.fill("29,51 33,55 38,55 43,51.6 46,49 47.6,53 43,58 36,60 30,57.6", ash[3]);
  c.fill("30,55 36,57.6 44,55 47,52 47,55 42,58.6 35,60 30,58", ash[1], collar);
  c.edge(collar, ash[0]);

  // The shawl, drawn close.
  const far = c.fill("27,52 19,55 13,61 10,72! 26,72! 32,66 30,58", violet[2]);
  c.fill("20,57 15,62 13,72! 18,72! 20,65 24,59", violet[3], far);
  c.line("26,57 23,64 22,72", violet[1], far);
  c.edge(far, violet[0]);
  const near = c.fill("47,51 55,54 61,60 64,68 64,72! 27,72! 33,67 42,62 46,57", violet[2]);
  c.fill("52,55 58,59 61,66 60,72! 53,72! 55,64", violet[3], near);
  c.fill("54,57 58,61 58,64 55,61", violet[4], near);
  c.line("49,57 48,64 42,69 40,72", violet[1], near);
  c.line("45,62 37,67 33,72", violet[1], near);
  c.edge(near, violet[0]);
  c.line("47,52 45,58 40,62.6 32,67 28,71", plum[4], near);

  const face = drawTiltedFace(c, tamsinHead, "20,12 48,12 45,27 41,25 38,20 33,17.6 28,18 24,21 21,27");
  const key = {
    k: "#33191d", w: "#f7f0ea", s: "#beb4b4", p: iris[0], d: iris[1], i: iris[2], l: iris[3], L: iris[4],
    r: skin[1], q: skin[2], h: skin[4], b: hair[1], B: hair[2], m: "#8c443f", t: "#bd7168", v: "#c48a78",
  };
  // Brows drawn up toward the middle; heavy lids, and the skin under them bruised with sleeplessness.
  c.stamp(29, 20, [
    ".BB.......",
    "BBBBBb....",
    "...BBBBbb.",
    ".......bbb",
    "..........",
    "...qqqqq..",
    "..hhhhhhq.",
    "..rrrrrrr.",
    ".kkkkkkkkk",
    "..wdpdis.k",
    "..wilLsr..",
    "...rrrrr..",
    "..vvvvvv..",
    "...qqqq...",
  ], key);
  c.stamp(21, 22, [
    "....BB.",
    "..BBBB.",
    ".bBB...",
    ".b.....",
    "..qqq..",
    ".hhhhq.",
    ".rrrrr.",
    ".kkkkk.",
    ".wdpdk.",
    ".wilr..",
    "..rrr..",
    "..vvvv.",
    "...qq..",
  ], key);
  // A long thin nose.
  c.stamp(23, 30, ["...q.", "...q.", "..hq.", "..hq.", ".hhqr", ".hhhr", "..rr."], key);
  // Lips pressed small, the corners down.
  c.stamp(27, 39, ["..mm..", "mmttmm", "m.tt.m", "..qq.."], key);
  c.line("31.4,35.6 34,38 34.4,41", skin[2], face);
  // The hollow of the cheek, and light on the bone above and on her chin.
  c.fill("37,34 41,31 41,37 37,41 35.6,39", skin[2], face);
  c.stamp(35, 33, [".hh.", "hhh."], key);
  c.stamp(27, 43, ["hhh"], key);

  ear(c, skin, "41.6,26 44.6,24.4 46.2,27 45.2,31 42.2,33.4", [[43, 27], [43, 28], [44, 30]]);
  const bare = c.pixels.slice();
  const cap = c.fill("20.8,24 19.4,19 21.4,13.6 26,9.6 34,7.6 42,8.6 48,13 50.6,19 50,28 47,37 44,33 44.6,27 42,22 38,18 32,16 26,17.6 23,21", hair[2]);
  // Drawn back loosely over the ear from an off-centre parting, most of it coming down.
  locksOnSkull(c, hair, { cap, bare, brow: "29.4,15 34,17 39,21 42,26 42,29 23,29 23.6,22 26,17.6", partings: ["30,8.6 29.6,11 29.6,14"], clumps: [
    { through: "44,11 51.4,20 49,33 44,46", wide: 8.4, root: 0.7, tone: 2, seam: 0, shine: [0.2, 0.36] },
    { through: "38,9 47.6,16 49.4,28 45.6,42", wide: 7, root: 0.7, tone: 3, seam: 1, shine: [0.24, 0.42] },
    { through: "33,9 42,14 46.4,22 46.6,36", wide: 6, tone: 3, seam: 1, shine: [0.28, 0.46] },
    { through: "31,9.6 37,14 41.6,20 44,27", wide: 5, tone: 3, seam: 1, shine: [0.36, 0.6] },
    { through: "29,9 22,14 20,24 20.6,38", wide: 5.6, root: 0.7, tone: 3, seam: 0, shine: [0.24, 0.44] },
    { through: "29,10 25,14 22.6,19 21.6,28", wide: 4, tone: 3, seam: 1 },
  ] });
  // Two strands that won't stay back.
  c.line("35,13 40,18 41.4,24 40.4,31 41,36", hair[3]);
  c.line("29,13 27,18 26.4,23", hair[3]);

  // The plait over her near shoulder, tied off in violet.
  const plait = c.fill("44,40 50,38 52.6,43 53.6,49 53,56 51,62 47.6,63 45.4,59 46.4,52 45,46", hair[2]);
  c.edge(plait, hair[0]);
  for (const [y, x] of [[42, 45], [47, 46], [52, 46.4], [57, 46]] as const) {
    c.fill(`${x + 0.6},${y} ${x + 4},${y - 2} ${x + 6},${y - 0.6} ${x + 4},${y + 2.6} ${x + 1.6},${y + 3}`, hair[3], plait);
    c.line(`${x + 1.6},${y + 0.4} ${x + 4},${y - 1.2}`, hair[4], plait);
    c.line(`${x + 0.4},${y + 1} ${x + 2.4},${y + 3.4} ${x + 5.6},${y + 1.6}`, hair[1], plait);
  }
  c.stamp(46, 62, ["vVVVVv", "dvvvvd"], { v: violet[3], V: violet[4], d: violet[0] });
  c.stamp(46, 64, [".oabo..", ".oabbo.", "oababo.", "o.ob.o."], { o: hair[0], a: hair[3], b: hair[2] });
  return c;
}
