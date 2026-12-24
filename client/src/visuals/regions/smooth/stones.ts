import { hash2 } from "../../overworld/paint/noise.js";

/**
 * Laid stone, measured in tiles: where a point falls among courses of cut stones, rounded cobbles or irregular
 * flagstones. Each answer gives the stone's own id (for its tone), how far inside its edge the point is (`inside`,
 * tiles, 0 at the joint's middle) and which way its nearest edge lies (`edgeY`: -1 the stone's top edge, 1 its foot),
 * so a painter can draw a soft joint, a lit top edge and a shaded foot.
 */
export interface StoneHit { id: number; inside: number; edgeY: number }

/** Signed distance inside a rounded rectangle of half-size (hx, hy), corner radius r: positive inside. */
function roundedInside(dx: number, dy: number, hx: number, hy: number, r: number): number {
  const qx = Math.abs(dx) - (hx - r), qy = Math.abs(dy) - (hy - r);
  const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0);
  return r - out;
}

export interface Courses { heights: readonly number[]; minLength: number; spanLength: number; radius: number; seed: number }

/** Cut stone in courses running east-west: each course its own height, each stone its own length. */
export function courseStone(u: number, v: number, c: Courses): StoneHit {
  const period = c.heights.reduce((a, b) => a + b, 0), cycle = Math.floor(v / period);
  let top = cycle * period, k = 0;
  while (v >= top + c.heights[k]!) top += c.heights[k++]!;
  const h = c.heights[k]!, row = cycle * c.heights.length + k;
  // Each course is laid in runs of RUN tiles, offset course by course, so finding a stone is a short walk anywhere.
  const shift = hash2(row, 7, c.seed) * RUN, block = Math.floor((u - shift) / RUN), start = block * RUN + shift;
  let from = start, n = 0, to = 0;
  for (;;) {
    to = Math.min(start + RUN, from + c.minLength + hash2(row * 977 + block, n, c.seed) * c.spanLength);
    if (start + RUN - to < c.minLength * 0.6) to = start + RUN;
    if (u < to || n > 16) break;
    from = to;
    n++;
  }
  const w = to - from, dx = u - (from + w / 2), dy = v - (top + h / 2);
  const inside = roundedInside(dx, dy, w / 2, h / 2, c.radius);
  return { id: hash2(row * 131 + n, block, c.seed), inside, edgeY: dy < 0 ? -1 : 1 };
}

const RUN = 4;

/** Rounded cobbles in offset rows `size` tiles high, each a little longer or shorter. */
export function cobble(u: number, v: number, size: number, seed: number): StoneHit {
  const row = Math.floor(v / size), shift = (row % 2) * 0.5 * size;
  const len = size * 1.15, col = Math.floor((u + shift) / len);
  const cx = col * len - shift + len / 2, cy = row * size + size / 2;
  const jx = (hash2(col, row, seed) - 0.5) * size * 0.12, jy = (hash2(col, row, seed + 1) - 0.5) * size * 0.1;
  const dx = u - cx - jx, dy = v - cy - jy;
  const inside = roundedInside(dx, dy, len / 2 - Math.abs(jx), size / 2 - Math.abs(jy), size * 0.38);
  return { id: hash2(col, row, seed + 2), inside, edgeY: dy < 0 ? -1 : 1 };
}

/** Irregular flagstones: cells of a jittered grid `size` tiles a side, split where two cells are about as near. */
export function flagstone(u: number, v: number, size: number, seed: number): StoneHit {
  const gx = Math.floor(u / size), gy = Math.floor(v / size);
  let d1 = 1e9, d2 = 1e9, id = 0, cy = 0;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const x = gx + i, y = gy + j;
      const px = (x + 0.2 + hash2(x, y, seed) * 0.6) * size, py = (y + 0.2 + hash2(x, y, seed + 9) * 0.6) * size;
      const d = Math.hypot(u - px, v - py);
      if (d < d1) { d2 = d1; d1 = d; id = hash2(x, y, seed + 3); cy = py; }
      else if (d < d2) d2 = d;
    }
  }
  return { id, inside: (d2 - d1) / 2, edgeY: v < cy ? -1 : 1 };
}
