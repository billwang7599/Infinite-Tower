import { Geo, type V } from "../../overworld/solids/geo.js";
import { SOLID_CELL as C } from "../../overworld/solids/atlas.js";

/** The wall's top, left to right as (x, height); two points at one x are a sheer break. */
export type Skyline = readonly (readonly [number, number])[];
export interface Opening { x0: number; x1: number; y0: number; y1: number }
type Span = readonly [number, number];

const heightIn = (top: Skyline, a: number, b: number, at: number): number => {
  const mid = (a + b) / 2, k = top.findIndex(([x], i) => i + 1 < top.length && x <= mid && mid <= top[i + 1]![0] && x < top[i + 1]![0]);
  const [x0, y0] = top[k]!, [x1, y1] = top[k + 1]!;
  return y0 + ((y1 - y0) * (at - x0)) / (x1 - x0);
};

/** What of `span` none of `others` covers. */
const uncovered = (span: Span, others: readonly Span[]): Span[] => others.reduce<Span[]>((left, [lo, hi]) =>
  left.flatMap(([a, b]): Span[] => [[a, Math.min(b, lo)], [Math.max(a, hi), b]]).filter(([a, b]) => b - a > 1e-3), [span]);

/**
 * A stone wall along x, `thick` through and facing -z, broken off along `top`, its openings cut right through. Its
 * courses run on unbroken from end to end: every piece is laid from the wall's own foot.
 */
export function ruinedWall(top: Skyline, openings: readonly Opening[], thick = 0.6, side: number = C.ruin, cap: number = C.ruinTop): Geo {
  const g = new Geo(), t = thick / 2, from: V = [top[0]![0], 0, 0];
  const cuts = [...new Set([...top.map(([x]) => x), ...openings.flatMap((o) => [o.x0, o.x1])])].sort((a, b) => a - b);
  const pieces = cuts.slice(1).map((b, i) => {
    const a = cuts[i]!, ya = heightIn(top, a, b, a), yb = heightIn(top, a, b, b), hole = openings.find((o) => o.x0 <= a && b <= o.x1);
    return { a, b, ya, yb, hole };
  });
  /** Its solid heights at one of its ends. */
  const spansAt = (p: (typeof pieces)[number] | undefined, y: number): Span[] =>
    !p ? [] : p.hole ? [[0, p.hole.y0] as const, [p.hole.y1, y] as const].filter(([lo, hi]) => hi - lo > 1e-3) : [[0, y]];
  pieces.forEach((p, i) => {
    const { a, b, ya, yb, hole } = p;
    const face = (lo: number, hiA: number, hiB: number) => {
      for (const z of [-t, t]) g.face([[a, lo, z], [b, lo, z], [b, hiB, z], [a, hiA, z]], [from[0], 0, z], [1, 0, 0], [0, 1, 0], side, [0, 0, z]);
    };
    const flat = (y0: number, y1: number, up: number) => g.quad([a, y0, -t], [b - a, y1 - y0, 0], [0, 0, thick], cap, [0, up, 0]);
    if (hole) {
      if (hole.y0 > 0) { face(0, hole.y0, hole.y0); flat(hole.y0, hole.y0, 1); }
      face(hole.y1, ya, yb);
      flat(hole.y1, hole.y1, -1);
    } else face(0, ya, yb);
    flat(ya, yb, 1);
    for (const [x, own, near, out] of [
      [a, spansAt(p, ya), spansAt(pieces[i - 1], pieces[i - 1]?.yb ?? 0), -1], [b, spansAt(p, yb), spansAt(pieces[i + 1], pieces[i + 1]?.ya ?? 0), 1],
    ] as const) {
      for (const [lo, hi] of own.flatMap((s) => uncovered(s, near))) {
        g.face([[x, lo, -t], [x, lo, t], [x, hi, t], [x, hi, -t]], [x, 0, -t], [0, 0, 1], [0, 1, 0], side, [out, 0, 0]);
      }
    }
  });
  return g;
}
