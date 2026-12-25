/** Bram, who trains newcomers: a lean old swordsman, his grey hair tied up, the beard long and pointed, one scar. */
import { EYES, PEOPLE_RAMPS } from "../../people/ramps.js";
import { Canvas } from "../canvas.js";
import { lock, locks } from "../hair.js";

const { hoar: hair, tan: skin, dove, coal, cream } = PEOPLE_RAMPS;
const iris = EYES.amber;

export function bram(): Canvas {
  const c = new Canvas(72, 72);

  // The tail of hair, tied high at the back, and its loose ends.
  locks(c, hair, [
    { through: "50,14 58,14 62,22 59,33", wide: 8, root: 0.5, tone: 2, seam: 0, shine: [0.35, 0.6] },
    { through: "50,13 57,11 64,17 65,27", wide: 6, root: 0.5, tone: 3, seam: 0, shine: [0.35, 0.6] },
    { through: "48,28 51,34 49,42", wide: 5, tone: 1, seam: 0 },
  ]);

  // The quilted coat: far shoulder, chest and near arm.
  const far = c.fill("26,49 18,52 11,57 8,64 7,72! 22,72! 24,60", coal[3]);
  c.fill("20,54 14,58 12,65 12,72! 9,72! 10,63", coal[4], far);
  c.edge(far, coal[0]);
  const coat = c.fill("26,50 20,55 18,62 18,72! 60,72! 60,60 55,53 46,49", dove[3]);
  c.fill("18,60 22,54 25,58 24,72! 18,72!", dove[2], coat);
  c.fill("50,56 60,54 60,72! 47,72! 51,64", dove[2], coat);
  // Quilting: seams both ways, a stitch lit beside each crossing.
  for (const x of [-12, -4, 4, 12, 20, 28, 36, 44]) {
    c.line(`${x + 14},50 ${x + 25},61 ${x + 38},73`, dove[1], coat);
    c.line(`${x + 34},50 ${x + 25},60 ${x + 16},73`, dove[1], coat);
  }
  for (const [x, y] of [[36, 57], [44, 57], [40, 62], [32, 62], [36, 67], [44, 67]] as const) c.dot(x, y, dove[4], coat);
  c.edge(coat, dove[0]);
  c.fill("22,56 27,58 40,68 44,72! 34,72! 24,64", cream[3], coat);
  c.fill("22,60 32,68 36,72! 32,72! 23,65", cream[2], coat);
  c.line("22,56 27,57 40,67 45,72", cream[0], coat);
  c.line("22,64 28,68 32,72", cream[0], coat);
  c.line("27,60 36,67 40,71", cream[4], coat);
  const arm = c.fill("52,55 59,54 66,61 69,72! 50,72! 50,63", coal[3]);
  c.fill("56,57 60,56 65,62 66,68 61,63", coal[4], arm);
  c.fill("50,61 54,66 53,72! 50,72!", coal[1], arm);
  c.line("66,68 61,69 57,72", coal[1], arm);
  c.line("55,60 57,65 56,70", coal[2], arm);
  c.edge(arm, coal[0]);

  // Neck and the wrapped collar.
  const neck = c.fill("33,38 46,31 47,42 49,52 32,52", skin[2]);
  c.fill("33,40 41,38 38,45 38,52 32,52", skin[1], neck);
  c.line("44,35 43,42 40,49", skin[1], neck);
  const inside = c.fill("44,42 50,39 54,43 53,51 46,52", coal[1]);
  c.edge(inside, coal[0]);
  const collar = c.fill("33,58 40,53 47,47 52,41 56,44 56,51 50,57 41,62 34,62", coal[3]);
  c.fill("35,60 43,56 51,51 56,46 56,52 49,58 40,62", coal[2], collar);
  c.edge(collar, coal[0]);
  c.line("34,57 41,53 48,47 53,42", coal[5], collar);
  const lapel = c.fill("29,48 33,53 35,62 30,60 25,54 26,49", coal[3]);
  c.fill("25,53 29,55 33,61 29,60", coal[2], lapel);
  c.edge(lapel, coal[0]);

  // Face: lean, the cheek hollow, the brow heavy.
  const face = c.fill("24,13 21.6,20 21.4,26 22.6,29 21.6,32 23,37 26,42 32,45 38,42 43,36 46,30 47,13", skin[3]);
  c.edge(face, skin[1]);
  c.fill("22,13 47,13 47,20 41,17 33,16 26,18 22,21", skin[2], face);
  c.fill("42,28 46,22 46,34 40,40 34,42 38,36", skin[2], face);
  c.line("25,19 29,18.5 34,19", skin[2], face);
  c.line("26,21.6 31,21 38,21.8", skin[2], face);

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
  // A long nose, bent where it was once broken, and the old scar down the near cheek.
  c.stamp(23, 31, ["...qh.", "..qhq.", ".hhhq.", "rhhhq.", ".rrqr."], key);
  c.stamp(37, 31, ["..c", ".c.", ".c.", "c..", "c.."], key);

  const ear = c.fill("45,25 48,23.5 50,26 49,31 46,35 44,34", skin[3]);
  c.edge(ear, skin[1]);
  c.stamp(46, 26, ["qq.", ".rq", ".r.", "q.."], key);

  // The beard: long, straight and pointed, with a drooping moustache laid over it.
  const beard = c.fill("46,29 45,35 43,41 40,47 36,53 30,61 27,54 25,47 22.6,40 23,37 27,38 33,37 39,37 43,32", hair[3]);
  c.fill("46,29 46,36 42,45 37,53 31,61 33,53 37,45 41,38 44,32", hair[2], beard);
  c.edge(beard, hair[0]);
  c.line("26,42 28,49 30,57", hair[2], beard);
  c.line("30,43 31,50 31,57", hair[1], beard);
  c.line("35,42 35,48 33,54", hair[2], beard);
  c.line("39,40 38,46 35,52", hair[1], beard);
  c.line("28,43 29,48 29,53", hair[5], beard);
  c.line("33,43 33,48 32,52", hair[4], beard);
  c.stamp(26, 38, ["mmmmm", ".qqq."], { m: "#5a2420", q: hair[1] });
  lock(c, hair, { through: "28,36 24,37 22,42 23,47", wide: 3.6, tone: 4, seam: 1, strands: false, shade: "right" });
  lock(c, hair, { through: "27,36 33,36 37,40 37,47", wide: 4.2, tone: 4, seam: 1, strands: false, shade: "left" });
  c.line("29,36 33,36 36,39", hair[5]);

  // Hair, combed back hard to the knot; a few strands come loose at the temple.
  const cap = c.fill("23,20 22,15 26,10 33,7 41,7 48,10 53,16 54,23 51,29 48,26 46,24 45,20 40,16 32,15 26,17", hair[3]);
  c.rim(locks(c, hair, [
    { through: "44,31 44,24 49,18 53,15", wide: 5.5, tone: 2, seam: 0, shade: "right", shine: [0.4, 0.7] },
    { through: "25,18 32,11 42,10 53,15", wide: 7, tone: 3, seam: 1, shade: "right", shine: [0.3, 0.6] },
    { through: "32,16 40,13 46,14 53,16", wide: 5, tone: 3, seam: 1, shade: "right", shine: [0.25, 0.55] },
    { through: "40,17 45,17 49,16 54,16", wide: 5, tone: 3, seam: 1, shade: "right", shine: [0.2, 0.6] },
    { through: "45,22 48,20 52,17", wide: 4, tone: 3, seam: 1, shade: "right" },
    { through: "27,15 22,19 21,29", wide: 3, tone: 4, seam: 1 },
  ], cap), hair[0]);
  const tie = c.fill("50,11 54,11 55,18 51,19", coal[3]);
  c.edge(tie, coal[0]);
  c.line("52,12 53,17", coal[5], tie);
  return c;
}
