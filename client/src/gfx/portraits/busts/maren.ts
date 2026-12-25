/** Maren, who keeps the pad in the Waking Hollow: warm and knowing, chestnut hair tied over one shoulder, in white. */
import type { Ramp } from "../../look/palette.js";
import { EYES, PEOPLE_RAMPS } from "../../people/ramps.js";
import { Canvas } from "../canvas.js";
import { lock, locks } from "../hair.js";

const { fair: skin, gilt } = PEOPLE_RAMPS;
const iris = EYES.teal;
const hair: Ramp = ["#24121a", "#4a2526", "#713c2f", "#96583b", "#c08250", "#ebbb7d"];
const robe: Ramp = ["#3a3850", "#77748c", "#a9a8b8", "#d5d3d6", "#efede6", "#ffffff"];
const trim: Ramp = ["#0b2a35", "#10495a", "#1a7381", "#2ba3a8", "#66cdc4", "#c5f2e2"];

export function maren(): Canvas {
  const c = new Canvas(72, 72);

  // The hood, lowered behind her neck.
  const hood = c.fill("41,42 51,37 60,41 64,49 60,57 46,58", robe[2]);
  c.fill("46,43 53,40 59,45 59,52 50,54", robe[1], hood);
  c.edge(hood, robe[0]);
  lock(c, hair, { through: "45,28 49,36 49,46", wide: 9, tone: 1, seam: 0 });

  // The robe: far shoulder, near shoulder, and the mantle laid over them with its teal hem.
  const body = c.fill("26,48 18,53 11,59 7,66 5,72! 67,72! 65,61 58,54 46,48", robe[3]);
  c.fill("16,60 20,62 20,72! 5,72! 8,66", robe[2], body);
  c.fill("48,62 56,64 58,72! 45,72!", robe[2], body);
  c.line("17,63 14,68 14,72", robe[1], body);
  c.line("55,65 58,68 59,72", robe[1], body);
  c.line("49,64 47,72", robe[1], body);
  c.edge(body, robe[0]);
  const sash = c.fill("27,60 34,60 36,72! 26,72!", trim[2]);
  c.fill("32,60 34,60 36,72! 33,72!", trim[1], sash);
  c.edge(sash, trim[0]);
  c.line("29,62 28,72", trim[4], sash);
  const mantle = c.fill("29,49 21,51 14,55 11,60 18,64 27,65 32,63 42,66 54,66 65,62 63,56 56,51 47,47", robe[4]);
  c.fill("11,58 18,60 28,61 32,58 42,62 54,62 65,58 65,64 54,68 42,68 32,64 18,66 11,62", robe[3], mantle);
  c.line("24,52 21,57 21,61", robe[2], mantle);
  c.line("19,54 16,59", robe[2], mantle);
  c.line("44,54 47,59 47,63", robe[2], mantle);
  c.line("52,52 56,57 57,63", robe[2], mantle);
  c.line("49,51 52,56 52,59", robe[1], mantle);
  c.line("11,58 18,62 27,63 32,61 42,64 54,64 65,60", trim[1], mantle);
  c.line("11,59 18,63 27,64 32,62 42,65 54,65 65,61", trim[3], mantle);
  c.line("13,60 18,62.6 24,63.4", trim[4], mantle);
  c.edge(mantle, robe[0]);

  // Neck and the crossed collar.
  const neck = c.fill("31,36 44,30 45,42 47,50 38,56 30,52 32,43", skin[3]);
  c.fill("30,38 45,31 44,36 39,41 36,46 34,53 29,52", skin[2], neck);
  c.fill("30,40 37,40.6 33,45 32,51 29,51", skin[1], neck);
  c.line("45,34 45,42 47,49", skin[1], neck);
  c.line("38,51 41,49 44,49", skin[2], neck);
  const right = c.fill("32,59 38,55 44,50 48,43 52,45 51,52 45,58 36,63", robe[4]);
  c.fill("34,61 42,58 50,51 52,46 52,53 45,59 36,64", robe[2], right);
  c.edge(right, robe[0]);
  c.line("32,58 38,54 44,49 48,43", trim[3], right);
  const left = c.fill("28,46 31,50 34,57 34,62 29,59 25,52 26,48", robe[3]);
  c.fill("25,51 29,55 32,61 28,59", robe[2], left);
  c.edge(left, robe[0]);
  c.line("28,46 31,50 34,57", trim[3], left);
  // A pendant cut like the pad's stone.
  c.stamp(31, 58, [
    "..g..",
    ".gyg.",
    "gtTtg",
    "GtwtG",
    ".GtG.",
    "..G..",
  ], { g: gilt[3], y: gilt[5], G: gilt[1], t: trim[3], T: trim[4], w: trim[5] });

  // Face: soft, a little older than she looks.
  const face = c.fill("23,16 21.4,24 21.2,29 20.8,33 22.6,37 26,40.6 30,43 33.4,42.4 38.4,39 42.4,34 45,29 46,16", skin[3]);
  c.edge(face, skin[1]);
  c.fill("22,16 46,16 46,27 43,27 42,22 37,19 31,20 27,24 23,27 21,27", skin[2], face);
  c.fill("43,30 46,25 45,33 41,37", skin[2], face);

  const key = {
    k: "#2b1420", K: "#7c3b38", w: "#ffffff", s: "#b8d2d6", p: iris[0], d: iris[1], i: iris[2], l: iris[3], L: iris[4],
    r: skin[1], q: skin[2], b: hair[2], B: hair[1], m: "#a03f45", t: "#e2716c", c: "#f6b9a2",
  };
  c.stamp(31, 21, [
    "..bbBBb..",
    ".b.....b.",
    ".........",
    "..rrrrr..",
    "..kkkkkk.",
    ".kkkkkkkk",
    "KksddwdkK",
    "..wdpddk.",
    "..wipdir.",
    "..wilLir.",
    "...lLLq..",
    "...KrKr..",
    "..cccc...",
  ], key);
  c.stamp(21, 23, [
    ".bBb..",
    "b...b.",
    "......",
    ".rrr..",
    ".kkkk.",
    "kkkkkk",
    "rsdwdK",
    "rwdpd.",
    "rwilL.",
    "..LLq.",
    "..rKr.",
    "..cc..",
  ], key);
  c.stamp(24, 33, [".q", "q.", "rq"], key);
  c.stamp(26, 37, ["m.....m", ".mttmm.", "..tt...", "..qq..."], key);

  // The ear with its drop of teal.
  const ear = c.fill("44,26 47,24.5 48,27 47,31 44.5,33", skin[3]);
  c.edge(ear, skin[1]);
  c.stamp(45, 27, ["qq", ".r", "q."], key);
  c.stamp(45, 33, ["g", "T", "t"], { g: gilt[3], T: trim[4], t: trim[2] });

  // Hair: a soft parted fringe, gathered low behind the ear.
  const cap = c.fill("22,25 19.6,20 21,13 27,7.6 35,5.6 44,7 51,12 55,20 54,29 51,37 46,36 47,28 45,24 42,19 36,16 29,16 25,19", hair[3]);
  c.rim(locks(c, hair, [
    { through: "36,8 48,11 54,21 51,38", wide: 8, tone: 2, seam: 0, shine: [0.35, 0.6] },
    { through: "34,8 45,12 50,22 49,37", wide: 8, tone: 3, seam: 1, shine: [0.35, 0.6] },
    { through: "32,8 42,13 47,21 48,29", wide: 7, tone: 3, seam: 1, shine: [0.35, 0.62] },
    { through: "30,8 37,13 42,20 44,37", wide: 6.5, tone: 3, seam: 0, shine: [0.32, 0.55] },
    { through: "30,8 34,13 38,18 41,26", wide: 7, tone: 3, seam: 1, shine: [0.35, 0.65] },
    { through: "30,8 30,14 32,19 35,23", wide: 6, tone: 3, seam: 1, shine: [0.35, 0.65] },
    { through: "31,7 23,11 19,20 20,35", wide: 6.5, tone: 3, seam: 0, shine: [0.32, 0.55] },
    { through: "31,8 25,14 23,20 24,26", wide: 6, tone: 3, seam: 1, shine: [0.32, 0.6] },
  ], cap), hair[0]);

  // The tied hair, brought forward over the near shoulder.
  locks(c, hair, [
    { through: "51,37 58,45 57,56 52,66", wide: 11, root: 0.5, tone: 2, seam: 0, shine: [0.25, 0.45] },
    { through: "51,37 55,46 54,56 49,64", wide: 8, root: 0.5, tone: 3, seam: 1, shine: [0.22, 0.42] },
    { through: "51,37 51,46 50,55 46,61", wide: 6, root: 0.6, tone: 3, seam: 1, shine: [0.25, 0.45] },
  ]);
  const tie = c.fill("48,35 54,35 55,40 49,41", trim[3]);
  c.fill("52,35 55,35 55,40 52,41", trim[2], tie);
  c.edge(tie, trim[0]);
  c.dot(50, 37, trim[5]);
  return c;
}
