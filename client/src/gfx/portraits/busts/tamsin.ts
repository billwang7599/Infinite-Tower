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
      24-38 24-37 25-36 26-35 28-33`,
  },
  chinTo: 33,
  neck: "31.4,38 32.4,44 31,54 43,54 47,46 43,43 41.6,39 41.6,34 38,32",
  shade: "30,36 31.4,45 30,54 33,54 33.6,46 37,43.6 42,37.6 43,32",
};

export function tamsin(): Canvas {
  const c = new Canvas(72, 72);

  locks(c, hair, [{ through: "42,24 46.4,34 44,46", wide: 9, root: 0.9, tone: 1, seam: 0 }]);

  // Narrow shoulders in an ash dress, buttoned to the throat.
  const dress = c.fill("28.1,47 20.1,51 14.3,57 10.9,72! 63.8,72! 61.5,58 54.5,51 46.5,46", ash[2]);
  c.fill("31.6,53 40.8,53 43,72! 30.4,72!", ash[3], dress);
  c.line("34.5,56 33.9,72", ash[1], dress);
  for (const y of [63, 67, 71]) c.dot(36, y, ash[5], dress);
  c.edge(dress, ash[0]);
  const neck = drawTiltedNeck(c, tamsinHead);
  c.line("39.1,40 36.8,46 35,50", skin[1], neck);
  c.line("41.9,41 41.9,46", skin[2], neck);
  const collar = c.fill("28.1,47 32.7,51 38.5,51 44.2,47.6 47.6,45 49.5,49 44.2,54 36.1,56 29.2,53.6", ash[3]);
  c.fill("29.2,51 36.1,53.6 45.4,51 48.8,48 48.8,51 43,54.6 35,56 29.2,54", ash[1], collar);
  c.edge(collar, ash[0]);

  // The shawl, drawn close.
  const far = c.fill("25.8,48 16.6,51 9.7,57 6.3,72! 31,72! 36,62 29.2,54", violet[2]);
  c.fill("17.8,53 12,58 9.7,72! 15.5,72! 17.8,61 22.4,55", violet[3], far);
  c.line("24.6,53 21.2,60 20.1,72", violet[1], far);
  c.edge(far, violet[0]);
  const near = c.fill("48.8,47 58,50 64.9,56 68.3,64 68.3,72! 25.8,72! 32.7,63 43,58 47.6,53", violet[2]);
  c.fill("54.5,51 61.5,55 64.9,62 63.8,72! 55.7,72! 58,60", violet[3], near);
  c.fill("56.8,53 61.5,57 61.5,60 58,57", violet[4], near);
  c.line("51.1,53 50,60 43,65 40.8,72", violet[1], near);
  c.line("46.5,58 37.3,63 32.7,72", violet[1], near);
  c.edge(near, violet[0]);
  c.line("48.8,48 46.5,54 40.8,58.6 31.6,63 27,67", plum[4], near);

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
  c.stamp(26, 38, [".mmmmm..", "m.ttt.mm", "...qq..."], key);
  c.line("31.4,35 34,36.6 35,39", skin[2], face);
  // The hollow of the cheek, and light on the bone above and on her chin.
  c.fill("37,34 40,31 40,35 36.6,39 35.6,38", skin[2], face);
  c.stamp(35, 33, [".hh.", "hhh."], key);

  ear(c, skin, "41.6,26 44.6,24.4 46.2,27 45.2,31 42.2,33.4", [[43, 27], [43, 28], [44, 30]]);
  const bare = c.pixels.slice();
  const cap = c.fill("20.8,24 19.4,19 21.4,13.6 26,9.6 34,7.6 42,8.6 48,13 50.6,19 50,28 47,37 44,33 44.6,27 42,22 38,18 32,16 26,17.6 23,21", hair[2]);
  // Drawn back loosely over the ear from an off-centre parting, most of it coming down.
  locksOnSkull(c, hair, { cap, bare, brow: "29.4,15 34,17 39,21 42,26 42,29 23,29 23.6,22 26,17.6", partings: ["30,8.6 29.6,11 29.6,14"], clumps: [
    { through: "43.6,11 49.6,20 48.4,33 44,46", wide: 7.6, root: 0.7, tone: 2, seam: 0, shine: [0.2, 0.36] },
    { through: "38,9 46.6,16 48.4,28 45.6,42", wide: 7, root: 0.7, tone: 3, seam: 1, shine: [0.24, 0.42] },
    { through: "33,9 42,14 46.4,22 46.6,36", wide: 6, tone: 3, seam: 1, shine: [0.28, 0.46] },
    { through: "31,9.6 37,14 41.6,20 44,27", wide: 5, tone: 3, seam: 1, shine: [0.36, 0.6] },
    { through: "29,9 22,14 20.4,22 22,32", wide: 5.6, root: 0.7, tone: 3, seam: 0, shine: [0.24, 0.44] },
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
