/** Hollis, who keeps the campfire: a big quiet man, brown and broad, his silver hair long and loose, in moss green. */
import { Canvas } from "../canvas.js";
import { locks } from "../hair.js";
import { ACCENTS, CLOTH, EYES, HAIRS, SKIN } from "../ramps.js";
import { tunic } from "../tunic.js";

const { moss, linen, leather } = CLOTH, orange = ACCENTS.orange;
const hair = HAIRS.silver, skin = SKIN.brown, iris = EYES.amber;

export function hollis(): Canvas {
  const c = new Canvas(72, 72);

  // The long hair behind, down past the shoulder.
  locks(c, hair, [
    { through: "51,18 58,32 59,52", wide: 12, root: 0.8, tone: 1, seam: 0 },
    { through: "46,24 52,40 54,58", wide: 12, root: 0.8, tone: 1, seam: 0 },
    { through: "21,24 16,36 16,54", wide: 8, tone: 1, seam: 0 },
  ]);

  tunic(c, moss, orange, 1.12);

  // A thick neck, the linen shirt, and the tunic laced across it in orange cord.
  const neck = c.fill("30,38 49,32 50,44 53,52 42,60 31,60 26,52 29,46", skin[3]);
  c.fill("28,42 49,35 48,40 41,46 37,52 35,58 26,54", skin[2], neck);
  c.fill("29,45 39,46.6 35,50 32,56 27,53", skin[1], neck);
  c.line("50,37 50,45 53,52", skin[1], neck);
  c.line("38,55 43,53 49,53", skin[2], neck);
  const shirt = c.fill("27,53 32,57 38,58 45,55 51,51 52,54 45,62 37,70 31,64", linen[3]);
  c.fill("27,55 33,60 37,69 31,64", linen[2], shirt);
  c.line("49,54 43,60 38,63", linen[2], shirt);
  c.line("38,61 38,68", linen[1], shirt);
  c.edge(shirt, linen[0]);
  const near = c.fill("38,72 42,64 48,57 51,49 55,47 58,50 58,57 52,64 45,72", moss[3]);
  c.fill("43,69 51,61 56,54 58,50 58,57 52,65 46,72", moss[2], near);
  c.edge(near, moss[0]);
  c.line("38,71 42,63 48,56 51,49 54,47", orange[3], near);
  c.line("48,55 51,49 54,47", orange[4], near);
  const far = c.fill("25,49 27,55 32,63 37,72 30,70 23,61 21,53", moss[2]);
  c.fill("21,56 26,62 33,71 29,70 22,61", moss[1], far);
  c.edge(far, moss[0]);
  c.line("25,49 27,55 32,63 36,71", orange[2], far);
  for (const [x, y] of [[33, 62], [35, 66]] as const) {
    c.line(`${x},${y} ${x + 4},${y + 1.4} ${x + 8},${y - 0.6}`, leather[1]);
    c.dot(x, y, leather[4]); c.dot(x + 8, y - 1, leather[4]);
  }

  // Face: broad and square, the cheekbones wide, a heavy jaw.
  const face = c.fill("21.6,13 19.6,20 19.6,27 20.6,30 19.6,33 20.2,39 22.8,44.4 28,48 35.4,47.6 41.4,43 45.6,36.6 48,30 49,13", skin[3]);
  c.edge(face, skin[1]);
  c.fill("22,13 48,13 49,28 45,30 43,23 38,19 30,18 25,20 21,25", skin[2], face);
  c.fill("45,31 49,25 48,34 42,43 35.6,47.6 41,40", skin[2], face);
  c.fill("28,21 34,21 33,23 28,23", skin[4], face);
  c.fill("37,34 41.6,33 41,36 36,37.4", skin[4], face);

  const key = {
    k: "#2a1214", w: "#fdf0dc", s: "#c5ab9a", p: iris[0], d: iris[2], l: iris[4], r: skin[1], q: skin[2], h: skin[4], H: skin[5],
    B: hair[4], b: hair[3], g: hair[2],
  };
  // Heavy lids over warm eyes, a fold beneath and creases at the corner.
  c.stamp(30, 23, [
    "...BBBBb..",
    ".BBBBBBBbb",
    ".bbbg.gggb",
    "...qqqqq..",
    "..rrrrrrr.",
    ".kkkkkkkkk",
    "..swdpwk.r",
    "..wwdldkr.",
    "...rkkr.rr",
    "....qqqq..",
  ], key);
  c.stamp(19, 24, [
    "..BBBb.",
    ".BBBBBb",
    ".bbgg..",
    "..qqqq.",
    ".rrrrr.",
    ".kkkkkk",
    "..wdwd.",
    "..wdlk.",
    "..rkkr.",
    "...qq..",
  ], key);
  // A broad nose, the folds beside a wide quiet mouth, and the chin.
  c.stamp(20, 32, ["....q..", "...hq..", "..hHhq.", "..hhhhr", ".rqqhrr", "..rrr.."], key);
  c.line("29,37 31.4,39 32,42", skin[2], face);
  c.stamp(23, 41, [".......m", "mmmmmmm.", ".hhhq...", "..qqq..."], { m: "#5b2622", h: skin[4], q: skin[2] });
  c.stamp(27, 46, ["qqq"], key);

  // Hair: opening off the brow and falling loose on both sides, over the ear.
  const cap = c.fill("20,24 19,17 23,10 31,6 40,5 49,8 55,14 58,24 57,34 53,38 49,32 47,24 43,17 36,13 29,13 24,17", hair[3]);
  c.rim(locks(c, hair, [
    { through: "50,12 59,24 61,54", wide: 9, tone: 2, seam: 0, shine: [0.2, 0.38] },
    { through: "44,9 55,20 57,60", wide: 9, tone: 2, seam: 0, shine: [0.2, 0.38] },
    { through: "38,8 50,16 53,36 53,64", wide: 9, tone: 3, seam: 0, shine: [0.2, 0.36] },
    { through: "33,9 44,13 48,25 47,42", wide: 7, tone: 3, seam: 1, shine: [0.25, 0.45] },
    { through: "32,9 40,12 44,18 45,28", wide: 6.5, tone: 3, seam: 1, shine: [0.35, 0.6] },
    { through: "31,8 21,14 17,28 15,56", wide: 7.5, tone: 3, seam: 1, shine: [0.2, 0.36] },
    { through: "32,9 37,12 39,16 39,23", wide: 5.5, tone: 3, seam: 1, shine: [0.4, 0.7] },
    { through: "31,9 25,12 21,18 20,32", wide: 5, tone: 4, seam: 1, shine: [0.35, 0.6] },
    { through: "31,9 27,13 25,18 26,23", wide: 5, tone: 3, seam: 1, shine: [0.4, 0.7] },
  ], cap), hair[0]);
  // A thin braid at the temple, bound in red.
  const braid = c.fill("48,29 52,29 52,46 49,46", hair[4]);
  c.edge(braid, hair[1], "left");
  c.edge(braid, hair[1], "right");
  for (let y = 31; y < 46; y += 3) c.stamp(49, y, ["ab.", ".ab"], { a: hair[5], b: hair[1] });
  c.stamp(48, 45, ["rRRr", "oRRr", ".ab.", ".a.b"], { r: orange[1], R: orange[3], o: orange[4], a: hair[4], b: hair[1] });
  return c;
}
