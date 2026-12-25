/**
 * The avatar everyone plays: short black hair in a messy fringe, bright blue eyes, a slate tunic and
 * half-cape edged in crimson.
 */
import { Canvas } from "../canvas.js";
import { locks } from "../hair.js";
import { drawFace, drawNeck, type Jaw } from "../head.js";
import { ACCENTS, CLOTH, EYES, HAIRS, LINE, METAL, SKIN } from "../ramps.js";
import { tunic } from "../tunic.js";
import { drawRefined, PLAYER_HAIRS } from "./player-hair.js";
import { drawBehind, drawCut, PLAYER_CUTS } from "./player-cuts.js";
import { drawHead, PLAYER_HEADS } from "./player-heads.js";

const { slate, linen, leather } = CLOTH, { brass } = METAL;
const hair = HAIRS.black, skin = SKIN.light, crimson = ACCENTS.crimson, iris = EYES.blue;

const jaw: Jaw = {
  skin, line: "#a83f45",
  face: "23,16 21.4,24 21,30 21.2,34.4 22.6,37.6 26,41.2 29.4,43.8 32.6,44 35,42.6 39.6,38 43.4,33.6 45,29 46,16",
  neck: "31.6,37 32.6,42 32.4,47 30.6,51 34,58 41,57 49,51 44.4,47.4 42.6,42 42.6,33 38,32",
};

/** Which head he has: `now` is the first one, drawn here; the rest are in player-heads.ts, player-hair.ts and player-cuts.ts. */
export type PlayerHead = "now" | keyof typeof PLAYER_HEADS | keyof typeof PLAYER_HAIRS | keyof typeof PLAYER_CUTS;
const has = <T extends object>(all: T, head: PropertyKey): head is keyof T => Object.hasOwn(all, head);

export function player(head: PlayerHead = "now"): Canvas {
  const c = new Canvas(72, 72), other = has(PLAYER_HEADS, head) ? PLAYER_HEADS[head] : undefined;
  const refined = has(PLAYER_HAIRS, head) ? PLAYER_HAIRS[head] : undefined;
  const cut = has(PLAYER_CUTS, head) ? PLAYER_CUTS[head] : undefined;

  // The hair behind: the nape, in the dark.
  if (cut) drawBehind(c, cut);
  else if (refined) refined.nape(c);
  else locks(c, hair, other?.nape ?? [
    { through: "46,26 50,33 53,41", wide: 7, tone: 1, seam: 0 },
    { through: "43,30 46,38 47,45", wide: 6, tone: 1, seam: 0 },
  ]);

  const { chest } = tunic(c, slate, crimson);
  // The backpack's strap, over the near shoulder and across the chest.
  const strap = c.fill("48,49 53,50 52,57 46,64 38,72! 31,72! 41,63 47,56", leather[3]);
  c.fill("47,57 52,56 47,63 39,72! 35,72! 43,63", leather[2], strap);
  c.edge(strap, leather[0]);
  c.line("48,52 47,57 41,64 34,71", leather[4], strap);
  c.stamp(40, 60, [".yyy.", "yGGGy", "yGgGy", "gGGGg", ".ggg."], { y: brass[4], g: brass[2], G: leather[1] });

  // A short cape thrown over the near shoulder, lined and edged in crimson.
  const cape = c.fill("45,51 54,50 62,53 68,60 71,72! 60,72! 57,66 52,62 47,57", slate[2]);
  c.fill("53,53 60,55 65,61 67,69 62,66 57,60", slate[3], cape);
  c.fill("55,53 60,56 62,60 57,57", slate[4], cape);
  c.line("50,55 56,61 60,67 62,72", slate[1], cape);
  c.line("58,55 64,62 67,71", slate[1], cape);
  c.edge(cape, slate[0]);
  c.line("47,58 52,63 57,67 59,72", crimson[1]);
  c.line("47,57 52,62 57,66 60,72", crimson[3]);
  c.line("47,56 52,61 55,64", crimson[4]);

  // Neck, shaded under the jaw, and the linen shirt open at the throat.
  c.fill("40,42 47,40 50,44 48,54 40,54", slate[1]);
  if (cut) drawCut(c, cut);
  else if (refined) drawRefined(c, refined);
  else if (other) drawHead(c, other);
  else firstHead(c);
  c.dot(34, 69, brass[4], chest);
  c.dot(34, 70, brass[2], chest);
  c.stamp(47, 54, [".gyg.", "gyyGg", "yyrRG", "gGRRG", ".GGG."], { g: brass[3], y: brass[5], G: brass[1], r: crimson[4], R: crimson[2] });
  return c;
}

/** The throat, the collar, the face and the hair as first drawn. */
function firstHead(c: Canvas): void {
  const neck = drawNeck(c, jaw);
  c.line("36,53 40,51 45,51", skin[2], neck);
  const shirt = c.fill("29,50 32,54 35,56 40,54 46,49 48,51 43,58 36,65 31,61 28,54", linen[3]);
  c.fill("29,53 32,57 35,60 36,65 31,61", linen[2], shirt);
  c.line("45,52 40,57 36,60", linen[2], shirt);
  c.line("36,58 36,64", linen[1], shirt);
  c.edge(shirt, linen[0]);

  // The tunic's standing collar, its edge piped in crimson.
  const near = c.fill("36,66 39,59 43,53 44.4,46 47,42 51,45 52,52 47,59 41,66", slate[3]);
  c.fill("40,63 46,57 49.6,51 51,45 53,53 48,60 41,67", slate[2], near);
  c.edge(near, slate[0]);
  c.line("36,64 39,58 43,52 44.6,46 47,42", crimson[3], near);
  c.line("44.4,48 45,45 47,42", crimson[4], near);
  const far = c.fill("28,46 30,51 32,58 35,66 29,62 25,55 25,49", slate[2]);
  c.fill("25,53 28,57 32,63 29,62", slate[1], far);
  c.edge(far, slate[0]);
  c.line("28,46 30,51 32,58 35,65", crimson[3], far);

  // Face.
  const face = drawFace(c, jaw);
  c.fill("22,18 44,16 44,27 40,26 36,24 24,26 22,28", skin[2], face);

  // Eyes, brows, nose and mouth, pixel by pixel.
  const key = {
    k: LINE[0], K: skin[0], b: hair[2], w: "#ffffff", s: "#b9c9e4", d: iris[1], i: iris[2], l: iris[3], L: iris[4], p: iris[0],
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
  c.stamp(25, 33, ["q.", "q.", ".r"], key);
  c.stamp(28, 37, [".....m", "mtttm.", ".qq..."], key);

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
    { through: "38,8 43,16 41,28", wide: 8, seam: 0, shine: [0.4, 0.7, 4] },
    { through: "28,9 22,15 22,28", wide: 6.5, seam: 0, shine: [0.35, 0.65] },
    { through: "37,8 38,17 34,27", wide: 9, seam: 0, shine: [0.35, 0.7, 4] },
    { through: "32,8 26,16 28,31", wide: 8.5, seam: 0, shine: [0.35, 0.65, 4] },
    { through: "33,9 32,18 32,25", wide: 5, seam: 0, shine: [0.4, 0.7] },
  ], tufts), hair[0]);
}
