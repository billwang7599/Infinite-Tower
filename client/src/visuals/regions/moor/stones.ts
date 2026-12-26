import { SOLID_CELL as C } from "../../overworld/solids/atlas.js";
import { Geo, type V } from "../../overworld/solids/geo.js";

/** The moor's stone: dark grit, a few darker still, and here and there one weathered pale. */
export const GRIT = C.iron, DARK = C.ironDark, WORN = C.ruinTop;

export const anyStone = (rand: () => number): number => { const r = rand(); return r < 0.13 ? WORN : r < 0.4 ? DARK : GRIT; };

type Rand = () => number;
export interface Lying {
  at: V;
  /** Its reach along its length, up and across, in tiles. */
  half: V;
  yaw: number;
  side?: number;
  top?: number;
}

/** Where on its picture a stone is cut from: a spot of its own, between two of the grit's dark upright lines, which
 * would read as the grain of wood. */
const between = (rand: Rand): number => (Math.floor(rand() * 4) * 8 + 1.3) / 32;
const patch = (s0: number, t0: number, s: number, t: number): [number, number] => [s0 + s * 0.19, t0 + t * 0.3];

/** One rough stone, faceted as it broke: a lumpy belly between a smaller foot and a smaller, tilted top. */
export function stone(g: Geo, rand: Rand, { at, half, yaw, side = anyStone(rand), top = rand() < 0.4 ? WORN : side }: Lying): void {
  const n = 6, c = Math.cos(yaw), s = Math.sin(yaw), tilt = (rand() - 0.5) * 0.35, s0 = between(rand), t0 = 0.05 + rand() * 0.6;
  const lump = Array.from({ length: n }, () => 0.8 + rand() * 0.2);
  const ring = (r: number, y: number, lean: number) => lump.map((l, i): V => {
    const a = ((i + 0.5) / n) * Math.PI * 2, x = Math.cos(a) * half[0] * r * l, z = Math.sin(a) * half[2] * r * l;
    return [at[0] + x * c + z * s, Math.max(0, at[1] + half[1] * (y + lean * Math.cos(a))), at[2] - x * s + z * c];
  });
  const rings = [ring(0.86, -1, 0), ring(1, 0.1 + (rand() - 0.5) * 0.3, tilt), ring(0.66, 1, tilt)];
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, [a, b, d, e] = [rings[k]![i]!, rings[k]![j]!, rings[k + 1]![j]!, rings[k + 1]![i]!];
      const out: V = [(a[0] + b[0]) / 2 - at[0], 0.1, (a[2] + b[2]) / 2 - at[2]];
      g.poly([a, b, d, e], [patch(s0, t0, 0, k / 2), patch(s0, t0, 1, k / 2), patch(s0, t0, 1, (k + 1) / 2), patch(s0, t0, 0, (k + 1) / 2)], side, out);
    }
  }
  g.poly(rings[2]!, rings[2]!.map((_, i) => patch(s0, t0, 0.5 + Math.cos(i) / 2, 0.5 + Math.sin(i) / 2)), top, [0, 1, 0]);
}

/** A tall stone stood on end by hand: broad and flat, narrowing, leaning a little, its head blunt and broken on the slant. */
export function standing(g: Geo, rand: Rand, x: number, z: number, height: number, wide: number, yaw: number): void {
  const n = 6, thick = wide * (0.58 + rand() * 0.14), lean = [(rand() - 0.5) * 0.3, (rand() - 0.5) * 0.24], slant = (rand() < 0.5 ? -1 : 1) * (0.1 + rand() * 0.14);
  const c = Math.cos(yaw), s = Math.sin(yaw), s0 = between(rand);
  const levels = [[0, 1], [0.25, 1.06], [0.6, 0.98], [0.88, 0.88], [1, 0.66]] as const;
  const rings = levels.map(([up, r]) => Array.from({ length: n }, (_, i): V => {
    const a = ((i + 0.5) / n) * Math.PI * 2, k = r * (0.9 + rand() * 0.16);
    const lx = Math.cos(a) * wide * k, lz = Math.sin(a) * thick * k, y = height * up + (up > 0.8 ? slant * Math.cos(a) * up : 0);
    return [x + lx * c + lz * s + lean[0]! * up, y, z - lx * s + lz * c + lean[1]! * up];
  }));
  for (let k = 0; k + 1 < rings.length; k++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = rings[k]![i]!, b = rings[k]![j]!;
      const at = (across: number, l: number): [number, number] => [s0 + across * 0.19, 0.04 + levels[l]![0] * 0.9];
      g.poly([a, b, rings[k + 1]![j]!, rings[k + 1]![i]!], [at(0, k), at(1, k), at(1, k + 1), at(0, k + 1)],
        GRIT, [(a[0] + b[0]) / 2 - x, 0, (a[2] + b[2]) / 2 - z]);
    }
  }
  const head = rings.at(-1)!;
  g.poly(head, head.map((_, i) => patch(s0, 0.3, 0.5 + Math.cos(i) / 2, 0.5 + Math.sin(i) / 2)), WORN, [0, 1, 0]);
}

/** Stones heaped by hand to a rough peak: `r` across its foot, `high`, no two courses alike. */
export function heap(g: Geo, rand: Rand, x: number, z: number, r: number, high: number, size: number): void {
  const courses = Math.max(2, Math.round(high / (size * 0.85)));
  for (let k = 0; k < courses; k++) {
    const up = k / courses, out = r * (1 - up) ** 0.8, many = Math.max(1, Math.round((out * Math.PI * 2) / (size * 1.45))), turn = rand() * 6;
    for (let i = 0; i < many; i++) {
      const a = turn + ((i + (rand() - 0.5) * 0.4) / many) * Math.PI * 2, big = size * (0.75 + rand() * 0.55), d = Math.max(0, out - size * 0.45);
      const at: V = [x + Math.cos(a) * d, up * high + big * 0.42, z + Math.sin(a) * d];
      stone(g, rand, { at, half: [big * 0.78, big * 0.46, big * 0.62], yaw: -a + Math.PI / 2 + (rand() - 0.5) * 0.7 });
    }
  }
  // Dark behind the gaps between them.
  g.ring(x, z, 9, r * 0.72, 0, r * 0.12, high * 0.92, C.ironDark);
}

/** A drystone wall, `length` along x (or z), about (0, 0): flat stones in broken courses, and a row of flat caps along
 * its top. `fallen`: how much of it has come down, 0 to 1. */
export function dyke(length: number, alongX: boolean, rand: Rand, fallen = 0.15, high = 0.72): Geo {
  const g = new Geo(), spot = (l: number, y: number, s: number): V => (alongX ? [l, y, s] : [s, y, l]), turn = alongX ? 0 : Math.PI / 2;
  const down = Array.from({ length: Math.ceil(length / 3) + 1 }, () => (rand() < fallen ? 0.35 + rand() * 0.3 : 1)), courses = 3;
  const topAt = (l: number) => { const t = (l + length / 2) / 3, i = Math.floor(t); return down[i]! + (down[Math.min(i + 1, down.length - 1)]! - down[i]!) * (t - i); };
  for (let k = 0; k < courses; k++) {
    for (let l = -length / 2 + 0.2; l < length / 2 - 0.1;) {
      const w = Math.min(0.24 + rand() * 0.2, Math.max(0.12, (length / 2 - l) / 2)), mid = l + w;
      if ((k + 0.5) / courses <= topAt(mid)) {
        stone(g, rand, { at: spot(mid, (k + 0.5) * high / courses, (rand() - 0.5) * 0.06), half: [w * 1.08, high / courses / 1.7, 0.3 - k * 0.035], yaw: turn + (rand() - 0.5) * 0.12 });
      }
      l += w * 2;
    }
  }
  for (let l = -length / 2 + 0.2; l < length / 2 - 0.1; l += 0.42 + rand() * 0.14) {
    if (topAt(l) > 0.92) stone(g, rand, { at: spot(l, high + 0.05, 0), half: [0.27, 0.08 + rand() * 0.05, 0.3], yaw: turn + (rand() - 0.5) * 0.35 });
    else if (rand() < 0.3) stone(g, rand, { at: spot(l, 0.1, (rand() < 0.5 ? -1 : 1) * (0.4 + rand() * 0.18)), half: [0.17, 0.11, 0.14], yaw: rand() * 3 });
  }
  return g;
}
