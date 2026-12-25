/**
 * The player's bare head, the same under every haircut: the throat, the shirt and high collar round it, the face
 * tilted to the far side, and the near ear. The face is given row by row, since at this size one pixel is a jaw corner.
 */
import type { Canvas, Mask, Path } from "../canvas.js";
import { ACCENTS, CLOTH, EYES, LINE, SKIN } from "../ramps.js";

const { slate, linen } = CLOTH;
const skin = SKIN.light, crimson = ACCENTS.crimson, iris = EYES.blue;
/** The strong line, down the far cheek and round the chin to `CHIN_TO`; the near jaw beyond it is softer. */
const line = "#a83f45", CHIN_TO = 34;

/** The face from its top row down: its first and last pixel in each. */
const FACE = {
  top: 18,
  rows: `22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 21-43 21-43 21-43 22-43 22-43 22-43 22-43 22-42 22-42 22-41
    23-40 24-39 25-38 26-37 28-36 29-34`,
};

const KEY = {
  k: LINE[0], K: skin[0], w: "#ffffff", s: "#b9c9e4", d: iris[1], i: iris[2], l: iris[3], L: iris[4], p: iris[0],
  r: skin[1], q: skin[2], m: "#9c3f44", t: "#e0706e",
};
const NEAR_EYE = [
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

function faceMask(c: Canvas): Mask {
  const mask = new Uint8Array(c.width * c.height);
  FACE.rows.trim().split(/\s+/).forEach((row, dy) => {
    const [from, to] = row.split("-").map(Number) as [number, number];
    for (let x = from; x <= to; x++) mask[(FACE.top + dy) * c.width + x] = 1;
  });
  return mask;
}

/** What a fringe right across the brow shades. */
const FRINGE_SHADE = "20,14 48,14 48,26 40,26 36,24 24,26 20,28";

export function drawHead(c: Canvas, browShade: Path = FRINGE_SHADE): void {
  c.fill("28,45 33,42 36,50 35,58 31,56", slate[1]);
  const neck = c.fill("32,36 33,43 32.6,47 32,56 40,56 46,46 43,40 43,33 38,32", skin[3]);
  // The jaw's shadow on the neck.
  c.fill("30,34 32,46 31,58 34,58 34.4,47 38.4,43.2 43.4,37.2 44,30", skin[2], neck);
  c.edge(neck, skin[1], "right");
  c.edge(neck, skin[1], "left");

  const shirt = c.fill("30,48 32,52 35,53.6 38,50 44,44.6 46,46 43,54 36,62 32,59 29,53", linen[3]);
  c.fill("30,49 33,54 35.6,56 36,62 32,59 29,53", linen[2], shirt);
  c.edge(shirt, linen[0]);
  const near = c.fill("36,64 38,56 42,50 44.6,44 46.4,39 50,41 52,49 47,58 41,65", slate[3]);
  c.fill("40,62 46,55 49,49 50,42 53,51 48,59 41,66", slate[2], near);
  c.edge(near, slate[0]);
  c.line("36,62 38,56 42,50 45,44 47,39", crimson[3], near);
  const far = c.fill("29,43 30.4,48 32,55 35,64 29,61 25,54 25.6,46", slate[2]);
  c.fill("25,51 28,55 32,61 29,61", slate[1], far);
  c.edge(far, slate[0]);
  c.line("28.6,43 30,48 31.6,55 35,63", crimson[3], far);

  const face = c.paint(faceMask(c), skin[3]);
  c.fill(browShade, skin[2], face);
  c.edge(face, skin[1], "right");
  c.edge(face, skin[1], "down");
  c.edge(face, skin[1], "left");
  face.forEach((on, i) => {
    if (on && c.pixels[i] === skin[1] && i % c.width <= CHIN_TO) c.pixels[i] = line;
  });
  c.stamp(30, 24, NEAR_EYE, KEY);
  c.stamp(21, 27, FAR_EYE, KEY);
  c.stamp(25, 33, ["qq.", "q..", ".q.", "..r"], KEY);
  c.stamp(28, 37, ["....m", "rttr.", ".q..."], KEY);

  const ear = c.fill("43,27 46,25 47.6,27.6 46.4,32 43,34.6", skin[3]);
  c.edge(ear, skin[1]);
  for (const [x, y] of [[44, 28], [44, 29], [44, 30], [45, 31]] as const) c.dot(x, y, skin[2]);
}
