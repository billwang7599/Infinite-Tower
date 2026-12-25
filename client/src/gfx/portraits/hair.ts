/** Hair as overlapping clumps: each a tapering lock with a dark seam on its shaded side and a broken band of shine. */
import type { Ramp } from "../look/palette.js";
import { trace, type Canvas, type Mask, type Path } from "./canvas.js";

export interface Lock {
  /** Down its middle, root to tip. */
  through: Path;
  /** Its widest, in pixels, and how wide it starts (as a part of that) and where along it is widest. */
  wide: number;
  root?: number;
  belly?: number;
  /** The tone it's filled with, and the lines round it. */
  tone?: number;
  seam?: number;
  /** Where along it the light catches, and how bright. */
  shine?: readonly [from: number, to: number, tone?: number];
  /** False to leave out the thin darker strand down a wide lock. */
  strands?: boolean;
  /** Which side of it is in the shade. */
  shade?: "left" | "right";
}

/** How wide a lock is, a part of its widest, that far along it. */
export function taper(t: number, root = 0.6, belly = 0.4): number {
  if (t < belly) { const k = t / belly; return root + (1 - root) * k * (2 - k); }
  const k = (t - belly) / (1 - belly);
  return Math.sqrt(1 - k) * (1 - k * 0.35);
}

export function lock(canvas: Canvas, ramp: Ramp, l: Lock): Mask {
  const spine = trace(l.through, false), last = spine.length - 1;
  /** The strip between two places across the lock (-1 its left side going down, 1 its right), over part of its length. */
  const strip = (from: number, to: number, t0 = 0, t1 = 1) => {
    const a: [number, number][] = [], b: [number, number][] = [];
    spine.forEach(([x, y], i) => {
      const t = i / last;
      if (t < t0 || t > t1) return;
      const p = spine[Math.max(0, i - 1)]!, q = spine[Math.min(last, i + 1)]!;
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const half = (l.wide / 2) * taper(t, l.root, l.belly), nx = (q[1] - p[1]) / len, ny = -(q[0] - p[0]) / len;
      a.push([x - nx * half * from, y - ny * half * from]);
      b.push([x - nx * half * to, y - ny * half * to]);
    });
    return canvas.cover([...a, ...b.reverse()]);
  };
  const tone = l.tone ?? 2, seam = l.seam ?? tone - 1, dark = l.shade === "left" ? 1 : -1;
  const body = canvas.paint(strip(1, -1), ramp[tone]!);
  if (l.strands !== false && l.wide > 4.5) canvas.paint(strip(dark * 0.3, dark * 0.62, 0.42, 0.86), ramp[tone - 1]!, body);
  if (l.shine) {
    // Broken into strands of their own lengths, the middle one brightest, so the band of light has ragged ends.
    const [from, to] = l.shine, long = to - from, glow = l.shine[2] ?? tone + 1;
    canvas.paint(strip(dark * -0.95, dark * -0.55, from + long * 0.2, to - long * 0.1), ramp[glow]!, body);
    canvas.paint(strip(dark * -0.6, dark * -0.05, from, to - long * 0.25), ramp[glow]!, body);
    canvas.paint(strip(dark * -0.1, dark * 0.3, from + long * 0.3, to), ramp[glow]!, body);
    canvas.paint(strip(dark * -0.6, dark * -0.2, from + long * 0.25, to - long * 0.45), ramp[Math.min(5, glow + 1)]!, body);
  }
  canvas.edge(body, ramp[Math.max(0, seam)]!, l.shade ?? "right");
  return body;
}

/** Several, each over the last; all the pixels they cover, with `over` added. */
export function locks(canvas: Canvas, ramp: Ramp, all: readonly Lock[], over?: Mask): Mask {
  const covered = over ? over.slice() : new Uint8Array(canvas.width * canvas.height);
  for (const l of all) lock(canvas, ramp, l).forEach((on, i) => { if (on) covered[i] = 1; });
  return covered;
}

/** A round skull's outline over the top, from the far side to the back, and the row down to which no hair stands outside it. */
const SKULL = "17.5,22! 17.6,18.6 18.9,14.6 22.7,10.6 28.5,7.9 35.3,7 42.1,7.9 47.9,10.6 51.7,14.6 53,18.6 52.8,22!", SKULL_TO = 17;

export interface OnSkull {
  clumps: readonly Lock[];
  /** Thin darker lines: under the clumps, and over them on the skull. */
  strands?: readonly Path[] | undefined;
  partings?: readonly Path[];
  /** The hair already drawn under the clumps, and the picture as it was before any. */
  cap: Mask;
  bare: readonly (string | null)[];
  /** The bare brow, where no fringe covers it. */
  brow?: Path;
}

/** Clumps lying close on a round skull, inside one dark outline. */
export function locksOnSkull(c: Canvas, ramp: Ramp, { clumps, strands = [], partings = [], cap, bare, brow }: OnSkull): Mask {
  const dome = c.cover(trace(SKULL, true));
  if (brow) c.cover(trace(brow, true)).forEach((on, i) => { if (on) dome[i] = 0; });
  c.paint(dome, ramp[2]);
  for (const path of strands) c.line(path, ramp[1], cap);
  const hair = locks(c, ramp, clumps, cap.map((on, i) => on | dome[i]!));
  for (let i = 0; i < SKULL_TO * c.width; i++) if (hair[i] && !dome[i]) { hair[i] = 0; c.pixels[i] = bare[i]!; }
  for (const path of partings) c.line(path, ramp[1], dome);
  softenSeams(c, ramp, hair);
  c.rim(hair, ramp[0]);
  return hair;
}

/**
 * Between one clump and the next a seam is only shade; it stays as dark as the outline where a clump ends on the face.
 * A dark pixel left alone where clumps cross goes too.
 */
export function softenSeams(c: Canvas, ramp: Ramp, hair: Mask): void {
  hair.forEach((on, i) => {
    if (on && c.pixels[i] === ramp[0] && hair[i - 1] && hair[i + 1] && hair[i + c.width]) c.pixels[i] = ramp[1];
  });
  const w = c.width, around = [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1], drawn = c.pixels.slice();
  hair.forEach((on, i) => {
    if (on && drawn[i] === ramp[1] && around.every((to) => hair[i + to] && drawn[i + to] !== ramp[1])) c.pixels[i] = drawn[i - 1]!;
  });
}
