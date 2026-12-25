/**
 * Other shapes for the player's head, to choose between: each one whole head, its eye line, nose, mouth, chin, jaw,
 * ear and neck on the same tilt and turn. The face is given row by row, since at this size one pixel is a jaw corner.
 */
import type { Canvas, Mask, Path } from "../canvas.js";
import { locks, type Lock } from "../hair.js";
import { ACCENTS, CLOTH, EYES, HAIRS, LINE, SKIN } from "../ramps.js";

const { slate, linen } = CLOTH;
const hair = HAIRS.black, skin = SKIN.light, crimson = ACCENTS.crimson, iris = EYES.blue;
/** The line down the far cheek and round the chin. */
export const line = "#a83f45";

type Spot = readonly [x: number, y: number];

export interface Head {
  /** The face from its top row down: its first and last pixel in each. */
  face: { top: number; rows: string };
  /** Where the chin ends, across: the strong line runs down the far cheek to here, and the near jaw beyond it is softer. */
  chinTo: number;
  neck: Path;
  /** The dark inside a high collar, behind the throat. */
  inside?: Path;
  /** The jaw's shadow on the neck. */
  shade: Path;
  shirt: { whole: Path; dark: Path };
  collar: { near: Path; nearDark: Path; nearTrim: Path; far: Path; farDark: Path; farTrim: Path };
  nearEye: Spot;
  farEye: Spot;
  marks: readonly { at: Spot; rows: readonly string[] }[];
  ear: Path;
  earFold: readonly Spot[];
  /** The hair behind the neck, and the cap, the fringe's shade, the tufts and the clumps over the skull. */
  nape: readonly Lock[];
  cap: Path;
  gaps: Path;
  tufts: readonly Lock[];
  crown: Path;
  clumps: readonly Lock[];
}

export const KEY = {
  k: LINE[0], K: skin[0], w: "#ffffff", s: "#b9c9e4", d: iris[1], i: iris[2], l: iris[3], L: iris[4], p: iris[0],
  r: skin[1], q: skin[2], m: "#9c3f44", t: "#e0706e",
};

export const NEAR_EYE = [
  "..qrrrr..",
  "..kkkkk..",
  ".kkkkkkkk",
  "K.sddwdkk",
  "..wdpdd.k",
  "..wipdir.",
  "..wilLir.",
  "...lLLq..",
  "...qrr...",
];
const FAR_EYE = [
  ".rrr..",
  ".kkkk.",
  "KkkkkK",
  "rsdwdq",
  "rwdpd.",
  "rwilL.",
  "..LLq.",
  "..rr..",
];

/** The path turned about the middle of the head; plus leans its crown to the near side. */
function lean(path: Path, degrees: number): Path {
  const a = (degrees * Math.PI) / 180, cx = 34, cy = 24;
  return path.trim().split(/\s+/).map((word) => {
    const sharp = word.endsWith("!") ? "!" : "", [x, y] = word.replace("!", "").split(",").map(Number) as [number, number];
    const dx = x - cx, dy = y - cy;
    return `${(cx + dx * Math.cos(a) + dy * Math.sin(a)).toFixed(2)},${(cy - dx * Math.sin(a) + dy * Math.cos(a)).toFixed(2)}${sharp}`;
  }).join(" ");
}
const leanAll = (all: readonly Lock[], degrees: number): Lock[] => all.map((l) => ({ ...l, through: lean(l.through, degrees) }));

export function faceMask(c: Canvas, { top, rows }: Head["face"]): Mask {
  const mask = new Uint8Array(c.width * c.height);
  rows.trim().split(/\s+/).forEach((row, dy) => {
    const [from, to] = row.split("-").map(Number) as [number, number];
    for (let x = from; x <= to; x++) mask[(top + dy) * c.width + x] = 1;
  });
  return mask;
}

/** The throat, the clothes that stand round it, the face and the hair. */
export function drawHead(c: Canvas, h: Head): void {
  if (h.inside) c.fill(h.inside, slate[1]);
  const neck = c.fill(h.neck, skin[3]);
  c.fill(h.shade, skin[2], neck);
  c.edge(neck, skin[1], "right");
  c.edge(neck, skin[1], "left");

  const shirt = c.fill(h.shirt.whole, linen[3]);
  c.fill(h.shirt.dark, linen[2], shirt);
  c.edge(shirt, linen[0]);
  const near = c.fill(h.collar.near, slate[3]);
  c.fill(h.collar.nearDark, slate[2], near);
  c.edge(near, slate[0]);
  c.line(h.collar.nearTrim, crimson[3], near);
  const far = c.fill(h.collar.far, slate[2]);
  c.fill(h.collar.farDark, slate[1], far);
  c.edge(far, slate[0]);
  c.line(h.collar.farTrim, crimson[3], far);

  const face = c.paint(faceMask(c, h.face), skin[3]);
  c.fill("20,14 48,14 48,26 40,26 36,24 24,26 20,28", skin[2], face);
  c.edge(face, skin[1], "right");
  c.edge(face, skin[1], "down");
  c.edge(face, skin[1], "left");
  face.forEach((on, i) => {
    if (on && c.pixels[i] === skin[1] && i % c.width <= h.chinTo) c.pixels[i] = line;
  });

  c.stamp(...h.nearEye, NEAR_EYE, KEY);
  c.stamp(...h.farEye, FAR_EYE, KEY);
  for (const { at, rows } of h.marks) c.stamp(...at, rows, KEY);

  const ear = c.fill(h.ear, skin[3]);
  c.edge(ear, skin[1]);
  for (const [x, y] of h.earFold) c.dot(x, y, skin[2]);

  const cap = c.fill(h.cap, hair[2]);
  c.fill(h.gaps, hair[1]);
  const tufts = locks(c, hair, h.tufts, cap);
  c.fill(h.crown, hair[2]);
  c.rim(locks(c, hair, h.clumps, tufts), hair[0]);
}

const CAP = "18,24 17,18 20,12 27,7 36,5 45,7 52,12 55,20 54,27 51,34 48,31 47,25 43,20 34,17 25,17";
const GAPS = "20,14 44,14 45,26! 42,23! 40,25! 38,21! 36,24! 33,20! 30,24! 27,21! 25,24! 21,22!";
const CROWN = "26,11 34,6 44,6 52,12 50,18 30,18";
const TUFTS: readonly Lock[] = [
  { through: "44,9 39,5 32,3", wide: 6, root: 1, belly: 0.1, seam: 0, shade: "left", strands: false },
  { through: "48,10 45,5 41,2", wide: 5, root: 1, belly: 0.1, seam: 0, strands: false },
];
/** Behind the ear, then the ones over the brow. */
const BACK: readonly Lock[] = [
  { through: "49,17 53,25 52,37", wide: 7, seam: 0 },
  { through: "51,13 57,20 60,30", wide: 6, seam: 0, shine: [0.25, 0.55] },
  { through: "45,9 52,16 54,30", wide: 7, seam: 0, shine: [0.3, 0.55] },
];
const FRINGE: readonly Lock[] = [
  { through: "38,8 43,16 41,28", wide: 8, seam: 0, shine: [0.4, 0.7, 4] },
  { through: "28,9 22,15 22,28", wide: 6.5, seam: 0, shine: [0.35, 0.65] },
  { through: "37,8 38,17 34,27", wide: 9, seam: 0, shine: [0.35, 0.7, 4] },
  { through: "32,8 26,16 28,31", wide: 8.5, seam: 0, shine: [0.35, 0.65, 4] },
  { through: "33,9 32,18 32,25", wide: 5, seam: 0, shine: [0.4, 0.7] },
];
const NAPE: readonly Lock[] = [
  { through: "46,26 50,33 53,41", wide: 7, tone: 1, seam: 0 },
  { through: "43,30 46,38 47,45", wide: 6, tone: 1, seam: 0 },
];

/** The reference's own head: tilted to the far side, a lock over the jaw's corner, a high collar. */
const reference: Head = {
  face: {
    top: 18,
    rows: `22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 21-43 21-43 21-43 22-43 22-43 22-43 22-43 22-42 22-42 22-41
      23-40 24-39 25-37 26-36 28-35 29-34`,
  },
  chinTo: 34,
  inside: "28,45 33,42 36,50 35,58 31,56",
  neck: "32,36 33,43 32.6,47 32,56 40,56 46,46 43,40 43,33 38,32",
  shade: "30,34 32,46 31,58 34,58 34.4,47 38,43 43,37 44,30",
  shirt: { whole: "30,48 32,52 35,53.6 38,50 44,44.6 46,46 43,54 36,62 32,59 29,53", dark: "30,49 33,54 35.6,56 36,62 32,59 29,53" },
  collar: {
    near: "36,64 38,56 42,50 44.6,44 46.4,39 50,41 52,49 47,58 41,65", nearDark: "40,62 46,55 49,49 50,42 53,51 48,59 41,66",
    nearTrim: "36,62 38,56 42,50 45,44 47,39",
    far: "29,43 30.4,48 32,55 35,64 29,61 25,54 25.6,46", farDark: "25,51 28,55 32,61 29,61", farTrim: "28.6,43 30,48 31.6,55 35,63",
  },
  nearEye: [30, 24],
  farEye: [21, 27],
  marks: [{ at: [25, 33], rows: ["qq.", "q..", ".q.", "..r"] }, { at: [28, 37], rows: ["....m", "rttr.", ".q..."] }],
  ear: "43,27 46,25 47.6,27.6 46.4,32 43,34.6",
  earFold: [[44, 28], [44, 29], [44, 30], [45, 31]],
  nape: NAPE,
  cap: lean(CAP, 5), gaps: lean(GAPS, 5), crown: lean(CROWN, 5),
  tufts: leanAll(TUFTS, 5),
  clumps: [
    ...leanAll(BACK, 5),
    { through: "24,10 17,18 18,38", wide: 6, seam: 0, shine: [0.3, 0.5] },
    { through: "41,9 44,20 40.6,38", wide: 7, seam: 0, shine: [0.26, 0.5] },
    ...leanAll(FRINGE, 5),
  ],
};

/** The reference head with its near jaw in one even climb: a pixel a row up to the ear, where it jumped two under the lock. */
const smooth: Head = {
  ...reference,
  face: {
    top: 18,
    rows: `22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 21-43 21-43 21-43 22-43 22-43 22-43 22-43 22-42 22-42 22-41
      23-40 24-39 25-38 26-37 28-36 29-34`,
  },
  shade: "30,34 32,46 31,58 34,58 34.4,47 38.4,43.2 43.4,37.2 44,30",
};

/** The same, without the loose wisps over the crown. */
const smoothTidy: Head = { ...smooth, tufts: [], crown: lean("26,11 34,7 43,8 51,14 50,18 30,18", 5) };

/** Upright: the chin under the face's own middle, a jaw corner below the ear, the neck set back. */
const upright: Head = {
  face: {
    top: 18,
    rows: `22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 21-43 21-43 21-43 22-43 22-42 22-42
      23-41 24-40 25-38 26-37 28-36 29-35 30-34`,
  },
  chinTo: 33,
  neck: "36,39 36.6,45 36,49 34,54 36,59 42,58 49,51 46,46.6 45.4,41 45.4,31 40,31",
  shade: "34,38 35,47.6 38,48 42,45 46,41 47,31",
  shirt: { whole: "31,51 34,54 37,56 42,53 47,48 49,50 44,58 37,65 32,61 30,55", dark: "31,54 34,57 37,60 37,65 32,61" },
  collar: {
    near: "37,66 40,59 45,53 46.6,46 49,42 53,45 54,52 48,59 42,66", nearDark: "41,63 47,57 51,51 53,45 55,53 49,60 42,67",
    nearTrim: "37,64 40,58 45,52 46.8,46 49,42",
    far: "30,47 32,52 34,58 36,66 30,62 26,55 26,49", farDark: "26,53 29,57 33,63 30,62", farTrim: "30,47 32,52 34,58 36,65",
  },
  nearEye: [31, 25],
  farEye: [22, 26],
  marks: [{ at: [25, 34], rows: ["q.", ".r"] }, { at: [27, 37], rows: [".....m", "mtttm.", ".qq..."] }],
  ear: "44,27 47,26 48,29 47,33 44,35",
  earFold: [[45, 29], [45, 30], [46, 31]],
  nape: NAPE, cap: CAP, gaps: GAPS, crown: CROWN, tufts: TUFTS,
  clumps: [
    ...BACK,
    { through: "25,10 18,17 18,33", wide: 6, seam: 0, shine: [0.3, 0.55] },
    { through: "43,11 46,21 42.6,36", wide: 6, seam: 0, shine: [0.26, 0.5] },
    ...FRINGE,
  ],
};

/** Between the two: a slight tilt, a round cheek, a short lower face and a small chin. */
const soft: Head = {
  face: {
    top: 18,
    rows: `22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-44 22-43 22-43 22-43 21-43 21-43 22-43 22-42 22-42 23-41
      24-40 25-38 27-37 28-35 30-33`,
  },
  chinTo: 34,
  neck: "34,36 35,42 34.6,46 32.6,51 35,58 41,56 48,49 44.6,44 44.4,38 44.4,30 38,30",
  shade: "32,34 33,43 36,45 41,42 45,37 46,30",
  shirt: { whole: "30,49 33,53 36,55 40,52 45,47 47,49 43,57 36,64 31,60 29,54", dark: "30,52 33,56 35.6,59 36,64 31,60" },
  collar: {
    near: "36,65 39,58 43,52 45,45 47.4,41 51,44 52,51 47,58 41,65", nearDark: "40,62 46,56 49.6,50 51,44 53,52 48,59 41,66",
    nearTrim: "36,63 39,57 43,51 45.2,45 47.4,41",
    far: "29,45 31,50 33,57 35,65 29,61 25,54 25,48", farDark: "25,52 28,56 32,62 29,61", farTrim: "29,45 31,50 33,57 35,64",
  },
  nearEye: [31, 24],
  farEye: [22, 26],
  marks: [{ at: [25, 34], rows: ["q.", ".r"] }, { at: [29, 37], rows: ["....m", "mttt.", ".qq.."] }],
  ear: "44,26 46.6,25 48,28 46,30.8 44,31.6",
  earFold: [[45, 28], [45, 29], [46, 30]],
  nape: NAPE,
  cap: lean(CAP, 2), gaps: lean(GAPS, 2), crown: lean(CROWN, 2),
  tufts: leanAll(TUFTS, 2),
  clumps: [
    ...leanAll(BACK, 2),
    { through: "25,10 18,17 18,35", wide: 6, seam: 0, shine: [0.3, 0.55] },
    { through: "41.4,10 44.8,21 41.4,36", wide: 6.5, seam: 0, shine: [0.26, 0.5] },
    ...leanAll(FRINGE, 2),
  ],
};

export const PLAYER_HEADS = { reference, smooth, smoothTidy, upright, soft } as const satisfies Record<string, Head>;
