/** The wanderer: the default character everyone plays, all messy dark hair, bright eyes and a red scarf. */
import { EYES, PEOPLE_RAMPS } from "../../people/ramps.js";
import { Canvas } from "../canvas.js";
import { lock, locks } from "../hair.js";

const { raven: hair, fair: skin, navy, scarlet, hide, gilt, dove } = PEOPLE_RAMPS;
const iris = EYES.blue;

export function player(): Canvas {
  const c = new Canvas(72, 72);

  // The hair behind: the nape, in the dark.
  locks(c, hair, [
    { through: "46,26 50,33 53,41", wide: 7, tone: 1, seam: 0 },
    { through: "43,30 46,38 47,45", wide: 6, tone: 1, seam: 0 },
  ]);

  // Coat: the far sleeve and shoulder, the chest with its open collar, then the near arm over them.
  const far = c.fill("24,49 16,52 10,57 7,64 5,72! 20,72! 24,60", dove[2]);
  c.fill("23,52 17,54 12,59 10,66 9,72! 13,72! 15,63 20,57", dove[3], far);
  c.line("16,72 17,66 20,61", dove[1], far);
  c.edge(far, dove[0]);
  const coat = c.fill("26,49 21,53 18,60 18,72! 58,72! 60,60 56,51 46,49", navy[2]);
  c.fill("36,56 46,55 52,60 51,68 44,72! 35,72! 33,64", navy[3], coat);
  c.fill("37,59 43,58 45,62 41,66 36,66", navy[4], coat);
  c.fill("18,58 24,56 24,72! 18,72!", navy[1], coat);
  c.fill("52,56 60,56 58,72! 48,72! 51,64", navy[1], coat);
  c.line("46,64 40,68 34,69", navy[2], coat);
  c.line("51,67 45,71 38,72", navy[1], coat);
  c.edge(coat, navy[0]);
  c.fill("24,54 29,53 30,62 29,72! 24,72! 25,62", gilt[2], coat);
  c.line("25,54 26,62 25,72", gilt[4], coat);
  c.line("30,54 31,62 30,72", navy[0], coat);
  c.line("23,54 24,62 23,72", navy[0], coat);
  for (const y of [62, 69]) { c.stamp(32, y, [".g.", "Gyg", ".g."], { g: gilt[1], G: gilt[3], y: gilt[5] }); }
  const arm = c.fill("52,56 60,54 66,61 69,72! 50,72! 49,63", dove[3]);
  c.fill("50,60 54,66 53,72! 50,72! 49,63", dove[1], arm);
  c.fill("57,66 60,68 61,72! 57,72!", dove[2], arm);
  c.line("64,65 60,69 59,72", dove[1], arm);
  c.edge(arm, dove[0]);
  const plate = c.fill("48,53 55,50 62,52 67,58 68,64 62,66 55,64 50,60", hide[3]);
  c.fill("52,54 57,52 61,54 63,57 57,56", hide[4], plate);
  c.fill("50,60 55,61 62,62 68,60 68,66 60,68 50,64", hide[2], plate);
  c.edge(plate, hide[0]);
  c.line("51,59 56,62 62,63 67,61", gilt[3], plate);
  c.line("52,59 56,61", gilt[4], plate);
  c.stamp(58, 57, ["yg", "gG"], { y: gilt[5], g: gilt[3], G: gilt[1] });

  // Neck, shaded under the jaw.
  const neck = c.fill("31,36 45,30 46,40 47,50 31,50 32,43", skin[3]);
  c.fill("30,38 46,31 45,36 40,42 36,47 35,51 30,51", skin[2], neck);
  c.fill("30,40 37,42 33,46 32,51 30,51", skin[1], neck);
  c.line("46,34 46,40 47,47", skin[1], neck);

  // Scarf: a fold at the back, the thick roll in front, its knot and the end hanging from it.
  const back = c.fill("44,43 50,41 55,45 56,50 50,54 44,52", scarlet[2]);
  c.edge(back, scarlet[0]);
  c.line("47,46 51,45 54,48", scarlet[1], back);
  const roll = c.fill("25,46 28,44 33,48 40,49 47,45 52,43 56,47 54,53 46,58 36,59 27,56 23,51", scarlet[3]);
  c.fill("25,54 32,56 41,55 50,51 57,44 57,54 46,60 34,61 24,58", scarlet[2], roll);
  c.fill("29,48 33,49 38,51 36,53 31,52", scarlet[4], roll);
  c.fill("44,49 49,46 51,46 48,50 43,52", scarlet[4], roll);
  c.line("25,49 29,52 33,54 40,54", scarlet[1], roll);
  c.line("39,51 44,53 50,49 54,46", scarlet[1], roll);
  c.line("26,53 31,56", scarlet[1], roll);
  c.line("45,56 51,52", scarlet[1], roll);
  c.edge(roll, scarlet[0]);
  const end = c.fill("35,55 41,55 45,62 45,69 41,72 37,68 36,62", scarlet[3]);
  c.fill("40,57 43,63 43,71 46,71 46,62", scarlet[2], end);
  c.line("38,58 39,63 40,67", scarlet[1], end);
  c.edge(end, scarlet[0]);
  const knot = c.fill("34,51 39,50 43,53 42,58 37,59 33,56", scarlet[3]);
  c.fill("35,52 39,51 41,53 37,54", scarlet[4], knot);
  c.line("36,57 39,55 42,55", scarlet[1], knot);
  c.edge(knot, scarlet[0]);

  // Face.
  const face = c.fill("23,16 21,24 21.3,30 21,33 22.3,37 25.5,40.6 29.5,43.6 33,43.4 38,40 42,35 45,30 46,16", skin[3]);
  c.edge(face, skin[1]);
  c.fill("22,18 44,16 44,27 40,26 36,24 24,26 22,28", skin[2], face);

  // Eyes, brows, nose and mouth, pixel by pixel.
  const key = {
    k: hair[0], K: hair[1], b: hair[2], w: "#ffffff", s: "#b9c9e4", d: iris[1], i: iris[2], l: iris[3], L: iris[4], p: iris[0],
    r: skin[1], q: skin[2], h: skin[4], m: "#9c3f44", o: "#6d2430", t: "#e0706e",
  };
  c.stamp(31, 24, [
    "..qrrrr..",
    "..kkkkk..",
    ".kkkkkkkk",
    "K.sddwdkk",
    "..wdpdd.k",
    "..wipdir.",
    "..wilLir.",
    "...lLLq..",
    "...qrr...",
  ], key);
  c.stamp(21, 26, [
    ".rrr..",
    ".kkkk.",
    "KkkkkK",
    "rsdwdq",
    "rwdpd.",
    "rwilL.",
    "..LLq.",
    "..rr..",
  ], key);
  c.stamp(23, 34, ["..q", "q.", "rq"], key);
  c.stamp(26, 37, ["......m", "mttttm.", "..qq..."], key);

  // The near ear.
  const ear = c.fill("44,26 47,25 48,28 47,32 44,34", skin[3]);
  c.edge(ear, skin[1]);
  c.dot(45, 28, skin[2]); c.dot(45, 29, skin[2]); c.dot(46, 30, skin[2]);

  // The hair over the skull: a dark cap, then its clumps from the crown, back to front.
  const cap = c.fill("18,24 17,18 20,12 27,7 36,5 45,7 52,12 55,20 54,27 51,34 48,31 47,25 43,20 34,17 25,17", hair[2]);
  // The fringe's own shade, so the gaps between its clumps close up before the brow.
  c.fill("20,14 44,14 45,26! 42,23! 40,25! 38,21! 36,24! 33,20! 30,24! 27,21! 25,24! 21,22!", hair[1]);
  const tufts = locks(c, hair, [
    { through: "44,9 39,5 32,3", wide: 6, root: 1, belly: 0.1, seam: 0, shade: "left", strands: false },
    { through: "48,10 45,5 41,2", wide: 5, root: 1, belly: 0.1, seam: 0, strands: false },
  ], cap);
  c.fill("26,11 34,6 44,6 52,12 50,18 30,18", hair[2]);
  c.rim(locks(c, hair, [
    { through: "49,17 53,25 52,37", wide: 7, seam: 0 },
    { through: "51,13 57,20 60,30", wide: 6, seam: 0, shine: [0.25, 0.55] },
    { through: "45,9 52,16 54,30", wide: 7, seam: 0, shine: [0.3, 0.55] },
    { through: "43,13 47,24 45,38", wide: 6, seam: 0, shine: [0.22, 0.5] },
    { through: "25,10 18,17 18,33", wide: 6, seam: 0, shine: [0.3, 0.55] },
    { through: "38,8 43,16 41,28", wide: 8, seam: 0, shine: [0.4, 0.7] },
    { through: "28,9 22,15 22,28", wide: 6.5, seam: 0, shine: [0.35, 0.65] },
    { through: "37,8 38,17 34,27", wide: 9, seam: 0, shine: [0.35, 0.7] },
    { through: "32,8 26,16 28,31", wide: 8.5, seam: 0, shine: [0.35, 0.65] },
    { through: "33,9 32,18 32,25", wide: 5, seam: 0, shine: [0.4, 0.7] },
  ], tufts), hair[0]);
  return c;
}
