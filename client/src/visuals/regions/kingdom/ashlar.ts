import type { GroundPaint } from "../tiles.js";

/**
 * Highmere's paving: pale hand-cut stone laid in courses of slightly differing height, each stone its own length and
 * shade, with a lit top edge, a shaded foot, thin mortar, a few chips and the odd worn hollow. Courses and joints are
 * reckoned from the chunk's corner, not the tile's, so stones run across tile edges instead of repeating per tile.
 */
const COURSES = [5, 5, 6] as const;
const PERIOD = COURSES.reduce((a, b) => a + b, 0);
const STONE = { minPx: 8, spanPx: 13 };
const TONES = ["#d3cab6", "#cbc2ad", "#dad1bd", "#c2b9a3", "#d0c6b0", "#c9c1b0", "#d6cfc0", "#c8bda4", "#bfb8a8"] as const;
const LIT = "#e0d9c7", SHADE = "#b4aa95", MORTAR = "#968c7a", CHIP = "#b7ad98", WORN = "#beb49f", MOSS = "#8f9a6a";

const hash = (a: number, b: number) => {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** The course a pixel row is in: its index (counted from the chunk's top), top row and height. */
export function courseAt(y: number): { index: number; top: number; height: number } {
  const cycle = Math.floor(y / PERIOD);
  let top = cycle * PERIOD, k = 0;
  while (y >= top + COURSES[k]!) top += COURSES[k++]!;
  return { index: cycle * COURSES.length + k, top, height: COURSES[k]! };
}

/** Where the stone covering pixel x of a course starts and ends (end exclusive). */
export function stoneAt(course: number, x: number): { from: number; to: number } {
  let from = -Math.floor(hash(course, 7) * STONE.minPx), n = 0;
  for (;;) {
    const to = from + STONE.minPx + Math.floor(hash(course, n) * STONE.spanPx);
    if (x < to) return { from, to };
    from = to;
    n++;
  }
}

export const ashlar: GroundPaint = (pen, x, y) => {
  for (let py = y; py < y + 16; py++) {
    const course = courseAt(py);
    for (let px = x; px < x + 16;) {
      const { from, to } = stoneAt(course.index, px), end = Math.min(to, x + 16), id = hash(course.index * 131 + from, 3);
      const row = py - course.top, w = end - px;
      let colour: string = TONES[Math.floor(id * TONES.length)]!;
      if (row === course.height - 1) colour = MORTAR;
      else if (row === 0) colour = LIT;
      else if (row === course.height - 2) colour = SHADE;
      pen.rect(px, py, w, 1, colour);
      if (row !== course.height - 1) {
        if (px === from) pen.rect(px, py, 1, 1, row === 0 ? LIT : MORTAR);
        if (end === to) pen.rect(end - 1, py, 1, 1, SHADE);
        // Wear, chips and moss, by place on the stone.
        const mid = Math.floor((from + to) / 2);
        if (id < 0.18 && row === 2 && mid >= px && mid < end) pen.rect(Math.max(px, mid - 2), py, Math.min(4, end - Math.max(px, mid - 2)), 1, WORN);
        const chip = hash(px * 17 + 5, py * 31 + 9);
        if (chip < 0.035) pen.rect(px + Math.floor(hash(px, py) * w), py, 1, 1, CHIP);
        if (id > 0.93 && row === course.height - 2 && px === from) pen.rect(px, py, 2, 1, MOSS);
      }
      px = end;
    }
  }
};
