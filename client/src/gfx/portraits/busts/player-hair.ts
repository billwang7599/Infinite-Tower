/**
 * The player's head tilted as in the reference, its face refined, with two ways to wear his hair: `short`, close to
 * his chibi, and `sleek`, close to the reference. The hair is one shape round the skull, then its few parting strands
 * and a dim, broken band of light, placed by hand.
 */
import type { Canvas, Path } from "../canvas.js";
import { ACCENTS, CLOTH, HAIRS, SKIN } from "../ramps.js";
import { faceMask, type Head, KEY, line, NEAR_EYE } from "./player-heads.js";

const { slate, linen } = CLOTH, hair = HAIRS.charcoal, skin = SKIN.light, crimson = ACCENTS.crimson;

export interface Hair {
  /** What hangs behind the neck. */
  nape: (c: Canvas) => void;
  /** All of it over the skull, round the brow, the near eye and the ear. */
  whole: Path;
  /** The parts in shade: the crown's rim, the ends, the far side. */
  dark: readonly Path[];
  strands: readonly Path[];
  /** The chips of light, a letter each. */
  shine: { at: readonly [x: number, y: number]; rows: readonly string[] };
  /** Skin seen between the fringe's clumps. */
  gaps?: { at: readonly [x: number, y: number]; rows: readonly string[] };
}

/** The cheek and chin of `short` and `sleek`. */
const ROUND: Head["face"] = {
  top: 18,
  rows: `22-43 22-43 22-43 22-43 22-43 22-43 22-43 21-43 21-43 21-43 21-43 21-43 21-43 21-43 20-43 20-43 20-43 21-42 21-42 22-41
    23-40 24-39 25-37 27-35 29-33`,
};
const FAR_EYE = [
  ".rrr..",
  ".kkkk.",
  "KkkkkK",
  "Ksdwdq",
  "KwdpdK",
  "KwilL.",
  ".qLLq.",
  "..rr..",
];

/** The throat, the clothes that stand round it, the face and the ear: all but the hair. */
export function drawRefinedFace(c: Canvas, shape: Head["face"], chin: readonly (readonly [x: number, y: number])[]): void {
  c.fill("28.6,47 33,45 36,52 35,60 31,58", slate[1]);
  const neck = c.fill("32,38 32.4,44 32.8,49 32.6,57 40,57 46,47 43,41 43,32 38,32", skin[3]);
  // The jaw's shadow, from the chin back to the ear.
  c.fill("30,36 31.4,46 32.6,58 34,58 33.8,50 35,46.6 39,43 43,37.6 44,30", skin[2], neck);
  c.edge(neck, skin[1], "right");
  c.edge(neck, skin[1], "left");

  const shirt = c.fill("30,51 32,54 35,55.6 38,51 44,45 46,46 43,54 36,63 32,60 29,55", linen[3]);
  c.fill("30,52 33,56 35.6,58 36,63 32,60 29,54", linen[2], shirt);
  c.edge(shirt, linen[0]);
  const near = c.fill("36,64 38,57 42,51 44.6,45.4 46.4,41 50,43 52,50 47,58 41,65", slate[3]);
  c.fill("40,62 46,55 49,50 50,44 53,52 48,59 41,66", slate[2], near);
  c.edge(near, slate[0]);
  c.line("36,62 38,57 42,51 45,45 47,41", crimson[3], near);
  const far = c.fill("28.4,46.4 30,51 32,57 35,65 29,61 25,55 25,49", slate[2]);
  c.fill("25,53 28,57 32,62 29,61", slate[1], far);
  c.edge(far, slate[0]);
  c.line("28.4,46.4 30,51 32,57 35,64", crimson[3], far);

  const face = c.paint(faceMask(c, shape), skin[3]);
  c.fill("20,14 48,14 48,26 40,26 36,24 24,26 20,28", skin[2], face);
  c.edge(face, skin[1], "right");
  c.edge(face, skin[1], "down");
  c.edge(face, line, "left");
  for (const [x, y] of chin) c.dot(x, y, line);

  c.stamp(30, 24, NEAR_EYE, KEY);
  c.stamp(21, 27, FAR_EYE, KEY);
  c.stamp(25, 33, ["qq.", "q..", ".q.", "..r"], KEY);
  c.stamp(28, 37, ["....m", "rttr.", ".q..."], KEY);

  c.stamp(43, 25, [".rr.", "hhhr", "hqhr", "hqhr", "hhqr", "qhqr", "rhr.", ".r.."], { ...KEY, h: skin[3] });
}

export function drawRefined(c: Canvas, h: Hair): void {
  drawRefinedFace(c, ROUND, [[27, 41], [28, 41], [29, 42], [30, 42], [31, 42], [32, 42], [33, 42]]);
  drawHair(c, h);
}

function drawHair(c: Canvas, h: Hair): void {
  const whole = c.fill(h.whole, hair[2]);
  for (const path of h.dark) c.fill(path, hair[1], whole);
  c.stamp(...h.shine.at, h.shine.rows, { a: hair[3], b: hair[4] });
  for (const path of h.strands) c.line(path, hair[1], whole);
  c.rim(whole, hair[0]);
  if (h.gaps) c.stamp(...h.gaps.at, h.gaps.rows, { q: skin[2], h: skin[3] });
}

const short: Hair = {
  nape(c) {
    c.rim(c.fill("42,30 49.6,28 48.8,32 48,34.6 50,38.6! 47.6,37.8 46.4,41! 44.6,39.4 42,38", hair[1]), hair[0]);
  },
  whole: `14,20.6 15,15.4 18.4,10.4 23.6,7 29,5.4 34,4.6 39,4.8 43.4,6.4 47.4,9.8 50.4,14.8 51.4,19.6 50.8,24.4 51.6,29.4! 49,29.6
    48.4,33 47.6,32 47,28! 46,26! 43.4,26! 43,29 42,33.4 38.6,38! 39.2,34 39.4,27 38.6,23! 37.4,19! 36,21.6 33.4,23.4 28.4,25!
    31,23.4 31.4,20.4! 29,24 26,26.6 22.4,28! 24,25.4 24.4,22.4! 22.4,26 21.2,29 20.8,33 21.4,38! 18,34 15.4,28`,
  dark: [
    "40.6,4.6 44,6 48,10 51.6,18 51,34 49,30 49.2,21 46.6,13",
    "28.4,25! 32.4,22 35.4,17 37.4,19 36,21.6 33.4,23.4", "22.4,28! 26,24.6 29.6,18.6 31.4,20.4 29,24 26,26.6",
    "21.4,38! 18.6,31 20.4,25 23,19.6 24.4,22.4 22.4,26 21.2,29 20.8,33", "43.4,26 43,29 42,33.4 38.6,38! 38.8,35.4 41.2,31 41.6,23",
    "47,27! 48.6,22 51.6,20 51.2,30 49.6,34! 47,33",
  ],
  strands: ["38,6 29,8 24,12.6 22.6,18", "39,6 35,9.6 32,14.6 31,20", "39,5 43.4,10 44.6,16 43.4,24", "39.6,14 38,19", "47,12 48.8,17", "18,16 16.6,22 17.4,29"],
  shine: {
    at: [14, 14],
    rows: [
      "......................................",
      "......................aa..............",
      ".......aa......ab....abba.............",
      "......abba....abba..aab.b......a......",
      "...a.abb.a....ab....abb.a.....ab......",
      "..ab.ab.......a.....ab.b......a.b.....",
      "..b..b..............a..........a......",
      "..a..a................................",
    ],
  },
};

const sleek: Hair = {
  nape(c) {
    c.rim(c.fill("42,30 49.4,28 48.2,33 47.4,36 48.6,39.4! 46,38.6 44.6,41! 42,38", hair[1]), hair[0]);
  },
  whole: `13.4,22 14,16 17,10.6 22.6,6.8 30,5 37,5 44,7.4 48.8,12 51,17.6 50.8,23.6 49,29.6 47.4,33 46,35! 47,32 47,28! 46,26! 43.4,26!
    43,31 42.4,35 38,39.4! 39.2,34 39.4,31 39.2,27 38.6,23! 33,23.4! 30,26! 25,26.4 22,27!
    21,30 20.8,34 21,38 23.4,45.4! 19.6,42 17.6,37 16.4,32 14.4,28`,
  gaps: { at: [23, 19], rows: ["......qq.", "..q...hq.", ".qh...qhq", ".h.....hh", ".qh.....h", "..q......"] },
  dark: [
    "24,8 31,5.4 38,5.6 45,8.6 49.4,14 51.4,22 50,31 47,35 47,29 49,22 46.6,14 40,8.6 32,7.2",
    "18.6,30 20,25 20.8,34 21,38 23.4,45.4! 19.4,40", "43.4,26 43,31 42.4,35 38,39.4! 41.4,33 41.4,24",
    "22,27! 23,24 30,23.4 30,26!", "31,23.4! 31,21.6 38.6,21.4 38.6,23.4!",
  ],
  strands: ["33,6 25,9 21.6,14 20.6,18", "19.6,24 20,30", "36,6 39.6,9 41.4,14", "41.6,19 41,26", "34,6 30,10 28.6,17", "40,7 45,11 47,18 46.6,25", "35,16 35,21", "25,17 26,24", "17,26 18,34"],
  shine: {
    at: [14, 14],
    rows: [
      ".......................a..............",
      "..........a......aa...abaa............",
      ".....aa..ab......bba.abbba............",
      "...aabb..aba....abba.bb.b......aa.....",
      "..abbba...ba....ab.b.ab.a.....abb.a...",
      "..abb.....a......a....a......abba.a...",
      "...ab.........................ba..aa..",
      "....a..............................a..",
    ],
  },
};

export const PLAYER_HAIRS = { short, sleek } as const satisfies Record<string, Hair>;
