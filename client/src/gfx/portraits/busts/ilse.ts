/** Ilse, Nyra's weaver by the lake: pale and still, long black hair parted in the middle, a silver thread across it. */
import type { Ramp } from "../../look/palette.js";
import { EYES, PEOPLE_RAMPS } from "../../people/ramps.js";
import { Canvas } from "../canvas.js";
import { locks } from "../hair.js";

const { pale: skin, dove } = PEOPLE_RAMPS;
const iris = EYES.violet;
const hair: Ramp = ["#0f0c1a", "#1d182c", "#2e2743", "#463c63", "#74659a", "#b9aad6"];
const shawl: Ramp = ["#1c0f33", "#37215c", "#543585", "#7750ae", "#a37dd3", "#dcc6f5"];
const silver: Ramp = ["#33364a", "#5f6780", "#8d96ac", "#c3cad8", "#e9edf5", "#ffffff"];

export function ilse(): Canvas {
  const c = new Canvas(72, 72);

  // The hair behind, falling past the shoulders.
  locks(c, hair, [
    { through: "50,16 58,34 58,54 61,70", wide: 13, root: 0.9, tone: 1, seam: 0 },
    { through: "46,24 50,42 51,60", wide: 14, root: 0.9, tone: 1, seam: 0 },
    { through: "20,24 17,40 16,58", wide: 8, root: 0.9, tone: 1, seam: 0 },
  ]);

  // Dress and shoulders.
  const dress = c.fill("28,49 20,54 13,60 10,72! 62,72! 61,60 54,53 45,48", dove[2]);
  c.fill("30,56 40,58 44,72! 28,72!", dove[3], dress);
  c.line("34,58 34,65 32,72", dove[1], dress);
  c.line("40,60 41,66 40,72", dove[1], dress);
  c.edge(dress, dove[0]);

  // Neck and the bare collarbones above a wrapped neckline.
  const neck = c.fill("32,36 43,31 44,42 47,50 41,57 33,57 28,51 32,45", skin[3]);
  c.fill("30,38 44,32 43,36 38,41 35,46 33,52 28,51", skin[2], neck);
  c.fill("31,40 37,40 33.5,45 32,50 29,50", skin[1], neck);
  c.line("44,34 44,42 47,49", skin[1], neck);
  c.line("37,52 40,50 45,50", skin[2], neck);
  c.line("33,53 30,51", skin[1], neck);

  // The violet shawl: the far side, then the near side crossing over it.
  const far = c.fill("28,49 19,52 11,57 6,64 4,72! 27,72! 34,66 33,59", shawl[2]);
  c.fill("20,54 13,59 9,66 8,72! 14,72! 16,65 22,59", shawl[3], far);
  c.line("25,54 21,61 20,71", shawl[1], far);
  c.line("29,56 26,63 25,71", shawl[1], far);
  c.edge(far, shawl[0]);
  c.line("29,50 33,58 34,64", silver[3], far);
  const near = c.fill("46,47 55,51 64,57 69,65 70,72! 26,72! 31,65 40,59 44,53", shawl[3]);
  c.fill("26,72! 32,66 42,60 47,54 50,58 44,66 40,72!", shawl[2], near);
  c.fill("52,54 58,57 61,62 55,60", shawl[4], near);
  c.line("49,55 47,62 40,68 37,72", shawl[1], near);
  c.line("55,60 53,66 48,72", shawl[1], near);
  c.line("62,61 63,67 61,72", shawl[1], near);
  c.edge(near, shawl[0]);
  c.line("46,48 44,54 40,60 31,66 27,71", silver[4], near);
  // Its hem of woven knots.
  for (const [x, y] of [[42, 60], [37, 64], [32, 68]] as const) c.stamp(x, y, [".s.", "sws", ".s."], { s: silver[2], w: silver[5] });

  // Face: a soft oval, a small pointed chin.
  const face = c.fill("23,16 21.6,24 21.4,29 21.2,33 23,37 26.4,40.6 30,43 32.6,42.4 38,38.6 42,33.6 44.6,28 45,16", skin[3]);
  c.edge(face, skin[1]);
  c.fill("22,16 46,16 45,30 42,30 41,23 36,18 30,18 25,22 22,28", skin[2], face);

  const key = {
    k: "#1a1024", K: "#6b3a5a", w: "#ffffff", s: "#c9c4e6", p: iris[0], d: iris[1], i: iris[2], l: iris[3], L: iris[4],
    r: skin[1], q: skin[2], b: hair[3], m: "#8f3c55", t: "#d8718a", c: "#f8c6c4",
  };
  // Eyes half closed, the lids tinted, long lashes at the corners.
  c.stamp(30, 21, [
    "...bbbbb..",
    ".bb.....b.",
    "..........",
    "...qrrrr..",
    "..rKKKKKr.",
    "..kkkkkkk.",
    "kkkkkkkkkk",
    ".ksddwdikk",
    "..wdpddir.",
    "..wwlLlr..",
    "...rKKr...",
    "..cccc....",
  ], key);
  c.stamp(21, 23, [
    ".bbb..",
    "b...b.",
    "......",
    ".rrr..",
    "rKKKK.",
    "kkkkkk",
    "kkkkkkk",
    ".sdwdk",
    ".wdpi.",
    ".wlLr.",
    "..KKr.",
    "..cc..",
  ], key);
  c.stamp(24, 34, [".q", "rq"], key);
  // A cat's small curled smile.
  c.stamp(25, 38, ["m.....m", ".mmtmm.", "...t...", "..qq..."], key);

  // Hair: parted in the middle, two long smooth curtains, one before the ear.
  const cap = c.fill("22,26 19,20 20,12 26,6.6 34,4.6 43,6 50,11 55,20 56,34 50,38 46,30 44,23 39,17 33,14 28,17 24,21", hair[2]);
  c.rim(locks(c, hair, [
    { through: "44,8 56,20 59,40 57,62", wide: 9, tone: 2, seam: 0, shine: [0.2, 0.36] },
    { through: "39,7 52,16 55,36 52,58", wide: 9, tone: 2, seam: 0, shine: [0.2, 0.36] },
    { through: "35,7 47,14 50,32 47,54", wide: 8, tone: 2, seam: 0, shine: [0.22, 0.38] },
    { through: "33,7 42,12 46,24 44,46", wide: 6.5, tone: 2, seam: 0, shine: [0.25, 0.42] },
    { through: "32,7 38,11 42,18 43,30", wide: 5.5, tone: 2, seam: 0, shine: [0.35, 0.62] },
    { through: "32,7 23,12 18,26 18,52", wide: 7.5, tone: 2, seam: 0, shine: [0.22, 0.38] },
    { through: "32,7 26,11 21,19 21,33", wide: 6, tone: 2, seam: 0, shine: [0.32, 0.55] },
  ], cap), hair[0]);
  // The silver thread over her brow, a small bead where the hair parts.
  c.line("20,17 25,16 32,16 40,14 48,12 53,12", silver[1]);
  c.line("20,16 25,15 32,15 40,13 48,11 53,11", silver[4]);
  c.stamp(31, 14, [".s.", "sLs", "sVs", ".V."], { s: silver[4], L: shawl[5], V: shawl[3] });
  return c;
}
