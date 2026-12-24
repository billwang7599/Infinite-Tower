import { mixRgb, rgbOf, tone, type Ramp, type Rgb } from "../../regions/palette.js";
import { fbm, hash2, smoothstep } from "./noise.js";
import type { CellPaint } from "./atlas.js";

const LICHEN = rgbOf("#9aa48a");

/**
 * Building blocks for the smooth atlases' cells. Everything repeats across a cell (s, t in 0..1), so faces tile.
 * Surfaces stay quiet: a soft wash of tone, then the pieces (blocks, boards, tiles) with soft joints in their own shade,
 * a lit upper edge and a shaded foot.
 */

/** Soft tone wash, -0.5..0.5, repeating across the cell; `freq` whole patches a side. */
export const wash = (s: number, t: number, freq: number, seed: number): number =>
  fbm(s * freq, t * freq, 3, seed, freq) - 0.5;

/** Inside a rounded rectangle centred (0,0) of half size (hx, hy), corner r: positive inside. */
export function inside(dx: number, dy: number, hx: number, hy: number, r: number): number {
  const qx = Math.abs(dx) - (hx - r), qy = Math.abs(dy) - (hy - r);
  return r - (Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0));
}

export interface Bond {
  ramp: Ramp;
  /** Courses up the cell and blocks along one; odd courses are shifted half a block. */
  courses: number;
  blocks: number;
  /** Joint and bevel widths, in the cell's units. */
  joint: number;
  bevel: number;
  round: number;
  /** Tone of the face, and how far blocks differ from one another. */
  base: number;
  spread: number;
  seed: number;
  /** Some blocks from another quarry: `share` of them (0..1) in `ramp`. */
  alt?: { ramp: Ramp; share: number };
}

/** Laid blocks (stone, brick, slabs) in courses, every block its own tone. */
export function bond(b: Bond): CellPaint {
  return (s, t) => {
    const h = 1 / b.courses, w = 1 / b.blocks, row = Math.floor(t / h), shift = row % 2 ? w / 2 : 0;
    const col = Math.floor((s + shift) / w), cx = col * w - shift + w / 2, cy = row * h + h / 2;
    const id = hash2((col + b.blocks) % b.blocks, row, b.seed);
    const k = inside(s - cx, t - cy, w / 2, h / 2, b.round);
    const solid = smoothstep(b.joint * 0.3, b.joint * 1.4, k);
    const rim = 1 - smoothstep(b.joint, b.joint + b.bevel, k);
    const own = b.base + (id - 0.5) * b.spread + wash(s, t, 2, b.seed) * 0.3;
    const lit = own + rim * (t > cy ? 0.3 : -0.25);
    const ramp = b.alt && hash2(row, (col + b.blocks) % b.blocks, b.seed + 1) < b.alt.share ? b.alt.ramp : b.ramp;
    return tone(ramp, -0.8 + (lit + 0.8) * solid);
  };
}

/** A plain soft-plastered face. */
export const plaster = (r: Ramp, base: number, seed: number): CellPaint =>
  (s, t) => tone(r, base + wash(s, t, 2, seed) * 0.5 + wash(s, t, 6, seed + 1) * 0.12);

/** Boards running along s (`acrossT` false) or up t, `count` a cell, soft seams in their own shade, a little grain. */
export function boards(r: Ramp, count: number, base: number, seed: number, upright = false): CellPaint {
  return (s, t) => {
    const across = upright ? s : t, along = upright ? t : s, k = Math.floor(across * count), f = across * count - k;
    const seam = smoothstep(0.02, 0.12, f) * smoothstep(0.02, 0.12, 1 - f);
    const grain = wash(along * 0.25 + k * 0.37, across, 4, seed) * 0.25;
    const own = base + (hash2(k, 0, seed) - 0.5) * 0.35 + grain + (f > 0.75 ? -0.12 : f < 0.25 ? 0.12 : 0);
    return tone(r, -0.85 + (own + 0.85) * seam);
  };
}

/** Rows of rounded roof tiles or shingles up the slope (t up the roof), each row shading where it laps the next. */
export function roofTiles(r: Ramp, rows: number, perRow: number, seed: number): CellPaint {
  return (s, t) => {
    const row = Math.floor(t * rows), f = t * rows - row, shift = row % 2 ? 0.5 / perRow : 0;
    const col = Math.floor((s + shift) * perRow), u = (s + shift) * perRow - col;
    // Each tile's lower edge is rounded: its foot curves up toward the tile's sides.
    const foot = 0.18 * (1 - Math.sin(u * Math.PI));
    const lap = smoothstep(foot, foot + 0.18, f);
    const id = hash2((col + perRow) % perRow, row % rows, seed);
    // Each tile fired a little apart (a few much darker or paler), the whole weathered in soft patches.
    const odd = id < 0.08 ? -0.35 : id > 0.94 ? 0.3 : 0;
    const own = -0.1 + (id - 0.5) * 0.4 + odd + wash(s, t, 2, seed) * 0.4;
    const side = Math.sin(u * Math.PI) * 0.18;
    const c = tone(r, mixTone(-0.85, own + side + f * 0.35, lap));
    // Lichen: pale grey-green flecks gathered where the weather wash is deepest, never on a tile's shaded lap.
    const lichen = smoothstep(0.22, 0.3, wash(s, t, 3, seed + 7)) * smoothstep(0.5, 0.62, hash2(Math.floor(s * 23) % 23, Math.floor(t * 23) % 23, seed + 8)) * lap;
    return mixRgb(c, LICHEN, lichen * 0.45);
  };
}

const mixTone = (a: number, b: number, k: number) => a + (b - a) * k;

/** Paints `over` on `under` where `mask` (0..1) says. */
export const layer = (under: Rgb, over: Rgb, mask: number): Rgb => mixRgb(under, over, Math.min(1, Math.max(0, mask)));

/** A soft band mask: 1 inside [a, b], easing out over `soft`. */
export const band = (x: number, a: number, b: number, soft: number): number =>
  smoothstep(a - soft, a + soft, x) * (1 - smoothstep(b - soft, b + soft, x));
