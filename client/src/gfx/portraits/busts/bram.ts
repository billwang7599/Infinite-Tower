/** Bram, who trains newcomers: an old swordsman, square-jawed and lined, short silver hair, a quilted ash coat. */
import { Canvas } from "../canvas.js";
import { locks } from "../hair.js";
import { ACCENTS, CLOTH, EYES, HAIRS, METAL, SKIN } from "../ramps.js";
import { tunic } from "../tunic.js";

const { ash, linen, leather } = CLOTH, { brass } = METAL, white = ACCENTS.white;
const hair = HAIRS.silver, skin = SKIN.tan, iris = EYES.amber;

export function bram(): Canvas {
  const c = new Canvas(72, 72);

  // The hair behind, cropped at the nape.
  locks(c, hair, [
    { through: "47,24 53,31 52,40", wide: 8, tone: 1, seam: 0 },
    { through: "45,28 49,35 48,43", wide: 6, tone: 1, seam: 0 },
  ]);

  const { chest } = tunic(c, ash, white);
  // Quilted like a training coat: seams both ways, a stitch catching the light where they cross.
  for (const x of [-12, -4, 4, 12, 20, 28, 36]) {
    c.line(`${x + 14},50 ${x + 25},61 ${x + 38},73`, ash[2], chest);
    c.line(`${x + 34},50 ${x + 25},60 ${x + 16},73`, ash[2], chest);
  }
  for (const [x, y] of [[36, 63], [44, 63], [40, 68], [48, 68], [32, 68]] as const) c.dot(x, y, ash[5], chest);

  // The white sash of a fighting master, folded across the chest.
  const sash = c.fill("20,59 26,61 42,70 45,72! 31,72! 21,66", white[3], chest);
  c.fill("20,63 32,70 35,72! 31,72! 21,67", white[2], sash);
  c.line("24,62 34,68 39,72", white[5], sash);
  c.line("28,65 35,70", white[1], sash);
  c.line("20,59 26,60 42,69 46,72", ash[0], chest);
  c.line("20,66 30,72", ash[0], chest);
  // A boiled-leather guard on the sword shoulder, strapped and riveted.
  const guard = c.fill("49,53 55,50 62,52 67,58 68,65 62,67 55,65 50,61", leather[3]);
  c.fill("52,54 57,52 61,54 63,57 57,56", leather[4], guard);
  c.fill("50,60 55,61 62,62 68,60 68,66 60,68 50,64", leather[2], guard);
  c.edge(guard, leather[0]);
  c.line("51,58 56,60 62,61 67,59", leather[1], guard);
  c.line("51,59 56,61 62,62 67,60", leather[5], guard);
  for (const [x, y] of [[53, 62], [59, 64], [65, 63]] as const) c.stamp(x, y, ["yb"], { y: brass[4], b: brass[2] });

  // Neck: corded with age, over the shirt and a wrapped collar.
  const neck = c.fill("33,38 46,31 47,42 49,52 32,54", skin[3]);
  c.fill("31,40 47,32 46,37 41,43 38,48 36,54 31,54", skin[2], neck);
  c.fill("32,42 39,43 35,48 34,54 31,54", skin[1], neck);
  c.line("46,35 46,42 48,49", skin[1], neck);
  c.line("43,41 42,46 40,51", skin[2], neck);
  const shirt = c.fill("30,51 34,55 40,54 47,49 48,52 42,60 35,65 30,59", linen[3]);
  c.fill("29,53 34,58 36,65 30,60", linen[2], shirt);
  c.line("46,52 40,57 36,60", linen[2], shirt);
  c.edge(shirt, linen[0]);
  const inside = c.fill("45,43 50,40 54,44 53,51 47,52", ash[1]);
  c.edge(inside, ash[0]);
  const near = c.fill("31,66 37,60 44,54 49,48 52,42 56,45 56,52 50,59 41,65 33,70", ash[3]);
  c.fill("33,68 43,62 51,55 56,48 56,53 50,60 40,67 33,71", ash[2], near);
  c.edge(near, ash[0]);
  c.line("31,65 37,59 44,53 49,47 52,42", white[3], near);
  c.line("45,53 49,48 52,43", white[5], near);
  const far = c.fill("28,47 30,53 34,61 33,66 28,61 24,54 25,49", ash[2]);
  c.fill("24,53 28,58 32,64 28,62", ash[1], far);
  c.edge(far, ash[0]);
  c.line("28,47 30,53 34,61", white[2], far);

  // Face: square and lean, the cheek hollow, the brow heavy.
  const face = c.fill("24,13 21.6,20 21.4,26 22.4,29 21.4,32 22,37 24,42 28.4,45.6 34.6,45.4 40,41.6 43.8,36 46,30 47,13", skin[3]);
  c.edge(face, skin[1]);
  c.fill("22,13 47,13 47,27 44,29 43,24 40,22 35,23 31,22 26,23 22,24", skin[2], face);
  c.fill("43,29 46,23 46,33 41,41 36,45 40,38", skin[2], face);
  c.line("41,34 39,37 36,39", skin[2], face);

  const key = {
    k: "#3a1c1c", w: "#fff4e6", s: "#cdbcb4", p: iris[0], d: iris[2], l: iris[4], r: skin[1], q: skin[2], h: skin[4],
    B: hair[4], b: hair[3], g: hair[1], G: hair[0], c: "#c9705a",
  };
  c.stamp(30, 23, [
    "...bbBBBb",
    ".bBBBBBbbg",
    "gBBBbbggg.",
    ".gggqqqrr.",
    "..kkkkkkk.",
    ".kswdpwkkr",
    "...wdldkr.",
    "...rrrrq..",
    ".....qq...",
  ], key);
  c.stamp(20, 24, [
    ".bBBb..",
    "bBBBBBg",
    "gbbbBbg",
    "..ggggq",
    "..kkkkk",
    "..wdwdk",
    "..wdlr.",
    "..rrrq.",
  ], key);
  // A long nose, bent where it was once broken; a flat mouth, pulled down at its corner; the old scar.
  c.stamp(23, 31, ["..qh.", "..hq.", ".hh..", ".rhq.", "..rr."], key);
  c.stamp(26, 39, ["mmmmm.", ".qqq.m"], { m: "#7c3630", q: skin[2] });
  c.stamp(28, 43, ["qqq"], key);
  c.dot(32, 37, skin[2]); c.dot(33, 38, skin[2]);
  c.stamp(37, 30, ["..c", ".c.", ".c.", "c..", "c.."], key);

  const ear = c.fill("45,25 48,23.5 50,26 49,31 46,35 44,34", skin[3]);
  c.edge(ear, skin[1]);
  c.stamp(46, 26, ["qq.", ".rq", ".r.", "q.."], key);

  // Hair: short and thick, brushed forward into an uneven fringe.
  const cap = c.fill("22,24 20,18 23,11 30,7 39,6 48,9 54,16 55.6,25 53,33 49,30 48,24 45,24 42,20 37,17 30,16 26,18", hair[3]);
  c.rim(locks(c, hair, [
    { through: "50,17 56,25 53,38", wide: 7, tone: 2, seam: 0, shine: [0.2, 0.5] },
    { through: "46,10 54,17 55,31", wide: 7, tone: 3, seam: 1, shine: [0.3, 0.55] },
    { through: "43,9 50,16 50,29", wide: 7, tone: 3, seam: 0, shine: [0.32, 0.6] },
    { through: "41,9 46,16 45,31", wide: 6, tone: 3, seam: 0, shine: [0.32, 0.6] },
    { through: "28,8 21,14 20,28", wide: 6, tone: 3, seam: 1, shine: [0.32, 0.6] },
    { through: "38,8 42,14 41,23", wide: 7, tone: 3, seam: 1, shine: [0.4, 0.75] },
    { through: "30,8 26,14 24,23", wide: 7, tone: 3, seam: 1, shine: [0.4, 0.75] },
    { through: "36,8 37,14 36,21", wide: 6.5, tone: 3, seam: 1, shine: [0.4, 0.75] },
    { through: "33,8 31,14 30,22", wide: 7, tone: 3, seam: 1, shine: [0.4, 0.75] },
  ], cap), hair[0]);
  return c;
}
