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
