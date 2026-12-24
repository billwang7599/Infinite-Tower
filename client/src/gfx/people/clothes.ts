/** Clothes, each made to go over the shared body, whatever it does. Colours are ramps, so one piece comes in any dye. */
import { along, at, trunk, TRUNK } from "./body.js";
import type { Limb, Skeleton } from "./pose.js";
import type { Part } from "./render.js";
import { ball, tube, type Ring } from "./shape.js";
import { joint, placed, type V3 } from "./space.js";

/** A crease on a shape: a soft line from (u, v) to (u, v), this wide round it, this much darker. */
export type Crease = readonly [u0: number, v0: number, u1: number, v1: number, wide: number, by: number];

export const creased = (creases: readonly Crease[]) => (u: number, v: number): number => {
  let sum = 0;
  for (const [u0, v0, u1, v1, wide, by] of creases) {
    if (v < Math.min(v0, v1) || v > Math.max(v0, v1)) continue;
    const on = u0 + ((u1 - u0) * (v - v0)) / (v1 - v0 || 1);
    let off = Math.abs(u - on) % 1;
    if (off > 0.5) off = 1 - off;
    if (off < wide) sum += by;
  }
  return sum;
};

/** For a cloth whose rings go up from its hem: its creases are still given from the top down. */
const hanging = (paint: (u: number, v: number) => number) => (u: number, v: number): number => paint(u, 1 - v);

const grown = (rings: readonly Ring[], by: number): Ring[] =>
  rings.map((r) => ({ ...r, w: r.w + by, d: r.d + by, ...(r.back === undefined ? {} : { back: r.back + by }) }));

/** Trousers: the seat and both legs, creased at the knee and gathered where the boots take them. */
export function trousers(s: Skeleton, ink: string): Part[] {
  return [
    { shape: trunk(s, grown(TRUNK.slice(0, 3), 0.1)), ink, group: "legs" },
    ...s.legs.map((leg, i): Part => ({
      shape: along(leg, [[0, 4], [0.35, 3.9], [0.8, 3.1], [1, 3], [1.35, 3.1], [1.7, 2.5], [2, 2]], s.hips.x, { square: 2.2 }),
      ink, group: `leg${i}`,
      paint: creased([[0.12, 0.42, 0.34, 0.5, 0.04, -0.8], [0.4, 0.05, 0.3, 0.2, 0.04, -0.7], [0.2, 0.52, 0.38, 0.58, 0.03, -0.6]]),
    })),
  ];
}

/** Boots to just under the knee, a turned cuff, a strap at the ankle and a sole. */
export function boots(s: Skeleton, ink: string, trim: string, high = 1.3): Part[] {
  return s.legs.flatMap((leg, i): Part[] => {
    const f = leg.frame, foot = (y: number, z: number, w: number, d: number): Ring => ({ at: placed(f, [0, y, z]), w, d });
    return [
      {
        shape: along(leg, [[high, 3.3], [high + 0.2, 3.2], [1.75, 2.5], [2.02, 2.3]], s.hips.x), ink, group: `boot${i}`, lift: 0.8,
        paint: creased([[0.1, 0.62, 0.4, 0.72, 0.06, -0.7], [0.4, 0.78, 0.15, 0.86, 0.06, -0.6]]),
      },
      {
        shape: tube([foot(-1.3, -3, 0.6, 0.8), foot(-1.2, -2.2, 2.1, 2.4), foot(-1.1, 0, 2.4, 2.8), foot(-1.7, 3.2, 2.6, 2.1),
          foot(-2.2, 5.8, 2.2, 1.6), foot(-2.5, 7.2, 0.6, 0.8)], f.x, { square: 2.4 }),
        ink, group: `boot${i}`, weight: 1.1, lift: 0.8,
      },
      {
        shape: tube([foot(-3.5, -3, 1.4, 0.7), foot(-3.5, 0, 2.3, 0.7), foot(-3.5, 4, 2.6, 0.7), foot(-3.4, 7.2, 1.2, 0.6)], f.x, { square: 4 }),
        ink, bias: -1.4, group: `boot${i}`,
      },
      { shape: along(leg, [[high - 0.1, 3.5], [high + 0.06, 3.75], [high + 0.12, 3.6]], s.hips.x, { smooth: 1 }), ink: trim, bias: 0.2, lift: 0.9 },
      { shape: along(leg, [[1.84, 2.75], [1.93, 2.75]], s.hips.x, { smooth: 1 }), ink: trim, bias: -0.4, lift: 0.9 },
    ];
  });
}

/** A fitted top over the trunk, from the hips to the neck, with the seam down its front. */
export function top(s: Skeleton, ink: string, creases: readonly Crease[] = [], by = 0.55): Part {
  return {
    shape: trunk(s, grown(TRUNK, by)), ink, group: "top",
    paint: creased([[0.36, 0.5, 0.3, 0.66, 0.02, -0.7], [0.14, 0.48, 0.2, 0.62, 0.02, -0.7], [0.3, 0.3, 0.38, 0.4, 0.03, -0.7],
      [0.7, 0.3, 0.74, 0.7, 0.02, -0.6], [0.82, 0.35, 0.78, 0.5, 0.02, -0.6], ...creases]),
  };
}

/** The skirt of a coat below the belt, open in front: `drop` long, flared by `flare`, its back streaming in a run. */
export function coatTail(s: Skeleton, ink: string, drop: number, flare: number, gap = 0.03, trim?: string, trimFrom = 0.88): Part[] {
  const { stream, sway } = s.pose, [l, r] = [s.legs[0].mid[2], s.legs[1].mid[2]];
  const ahead = Math.max(l, r, 0) * 0.35, behind = Math.min(l, r, 0) * -0.35;
  const ring = (t: number, by = 0): Ring => at(sway * t * 0.8, 4 - t * (drop + 4), 0.2 - stream * t * 1.6,
    6.2 + flare * t + by, 4.5 + flare * t * 0.7 + ahead * t + by, 4.7 + flare * t * 0.9 + (behind + stream * 2.4) * t + by,
    [0.25 + gap * (0.4 + t), 1.25 - gap * (0.4 + t)]);
  const folds: Crease[] = [0.36, 0.47, 0.6, 0.71, 0.8, 0.9, 1.03, 1.14].map((u, i) => [u, 0.25 + (i % 3) * 0.1, u + 0.012, 1, 0.016, -0.95]);
  const parts: Part[] = [{
    shape: trunk(s, [ring(1), ring(0.7), ring(0.35), ring(0)], { sides: 36 }), ink, group: "coat", lift: 2.2,
    paint: hanging(creased(folds)),
  }];
  if (trim) parts.push({ shape: trunk(s, [ring(1.02, 0.3), ring(trimFrom, 0.3)], { sides: 36, smooth: 1 }), ink: trim, group: "coat", lift: 2.3, weight: 1.2 });
  return parts;
}

/** A strip of the top from `from` to `to` round it (0.25 is the middle in front), between two heights: a shirt showing at
 * an open neck, the piping down a coat's edge, a tabard. */
export function strip(s: Skeleton, ink: string, from: number, to: number, low: number, high: number, by = 0.9, bias = 0): Part {
  const rings: Ring[] = [];
  for (let i = 0; i <= 6; i++) {
    const y = low + ((high - low) * i) / 6;
    const j = Math.max(1, TRUNK.findIndex((r) => r.at[1] >= y)), [a, b] = [TRUNK[j - 1]!, TRUNK[j]!];
    const t = (y - a.at[1]) / (b.at[1] - a.at[1]), on = (p: number, q: number) => p + (q - p) * t;
    rings.push(at(0, y, on(a.at[2], b.at[2]), on(a.w, b.w) + by, on(a.d, b.d) + by, on(a.d, b.d) + by, [from, to]));
  }
  return { shape: trunk(s, rings, { smooth: 1, sides: 10 }), ink, bias, weight: 1.4, lift: 0.2 };
}

/** A shoulder guard of two plates, on the left (1) or the right (-1). */
export function pauldron(s: Skeleton, side: 1 | -1, ink: string, rim: string): Part[] {
  const arm = s.arms[side === 1 ? 0 : 1], f = joint({ ...s.chest, at: arm.from }, [side * 0.6, 0.6, 0], 0, 0, side * 0.5);
  const plate = (y: number, w: number, ofInk: string, bias: number): Part => ({
    shape: tube([at(0, y - 2.2, 0, w, w), at(0, y - 0.6, 0, w * 0.96, w * 0.96), at(0, y + 1, 0, w * 0.6, w * 0.6), at(0, y + 1.5, 0, 0, 0)]
      .map((r) => ({ ...r, at: placed(f, r.at) })), f.x), ink: ofInk, bias, group: "pauldron", seam: true, weight: 1.1,
  });
  return [plate(-1.7, 4.3, ink, -0.2), { ...plate(-3, 4.5, rim, 0), lift: -0.6 }, plate(0.4, 4, ink, 0.2)];
}

/** A pouch on the belt, `turn` round from the front toward the left. */
export function pouch(s: Skeleton, turn: number, ink: string, stud: string): Part[] {
  const f = joint(s.hips, [Math.sin(turn) * 6.8, 2, Math.cos(turn) * 5.4], 0, turn);
  return [
    { shape: tube([at(0, -2.6, 0, 1.7, 1), at(0, -1.6, 0, 2.1, 1.4), at(0, 1.2, 0, 2, 1.2), at(0, 1.8, 0, 1.4, 0.6)]
      .map((r) => ({ ...r, at: placed(f, r.at) })), f.x, { square: 3 }), ink, lift: 2.6, paint: (_, v) => (v > 0.45 && v < 0.6 ? -1 : 0) },
    { shape: ball(f, [0, -0.6, 1.5], [0.6, 0.6, 0.4], 6), ink: stud, lift: 3, weight: 2 },
  ];
}

/** Sleeves from the shoulder to the wrist (`to` 2), or rolled at the elbow. */
export function sleeves(s: Skeleton, ink: string, to = 1.92, puff = 0): Part[] {
  return s.arms.flatMap((arm, i): Part[] => [{
    shape: along(arm, [[-0.22, 0], [-0.13, 1.8], [0.08, 3 + puff], [0.42, 2.8 + puff], [0.85, 2.3 + puff], [1, 2.35 + puff * 0.8], [Math.max(1.05, (1 + to) / 2), 2.4 + puff * 0.8],
      [to, 2.1 + puff]], s.chest.x),
    ink, group: `arm${i}`, lift: 0.3,
    paint: creased([[0.1, 0.42, 0.4, 0.52, 0.05, -0.8], [0.4, 0.5, 0.15, 0.6, 0.05, -0.6], [0.6, 0.45, 0.9, 0.55, 0.06, -0.7]]),
  }]);
}

/** A band round a limb: a cuff, a bracer, a wrap; `wide` its thickness round the limb. */
export const band = (limb: Limb, side: V3, from: number, to: number, wide: number, ink: string, bias = 0, end = wide): Part =>
  ({ shape: along(limb, [[from, wide], [(from + to) / 2, (wide + end) / 2 + 0.1], [to, end]], side), ink, bias, weight: 1.1 });

/** A belt round the waist, its buckle in front. `y` over the hips. */
export function belt(s: Skeleton, ink: string, buckle: string | null, y = 4, tall = 1.2, grow = 1.3): Part[] {
  const ring = (dy: number): Ring => at(0, y + dy, 0.3, 5.45 + grow, 3.9 + grow);
  const parts: Part[] = [{ shape: trunk(s, [ring(-tall), ring(tall)], { smooth: 1 }), ink, bias: 0.1, weight: 1.2, lift: 2.6 }];
  if (buckle) parts.push({ shape: ball(joint(s.chest, [0, y, 4.2 + grow]), [0, 0, 0], [1.7, 1.7, 0.7], 8), ink: buckle, bias: 0.5, weight: 1.6, lift: 3 });
  return parts;
}

/** A strap from one shoulder down to the other hip, front and back. */
export function strap(s: Skeleton, ink: string, from: 1 | -1, grow = 1): Part {
  const rings: Ring[] = [], steps = 24;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2, y = 9.5 + 6 * Math.cos(a), k = Math.sin(a);
    const w = (y > 12.5 ? 5.2 : 5.8) + grow;
    rings.push(at(from * Math.cos(a) * w * 0.98, y, k * (4.5 + grow) * (1 - 0.15 * Math.abs(Math.cos(a))), 1, 0.7));
  }
  return { shape: tube(rings.map((r) => ({ ...r, at: placed(s.chest, r.at) })), s.chest.z, { smooth: 1, sides: 8 }), ink, weight: 1.3 };
}

/** A scarf wound round the neck, its knot to one side and its ends down the back (none if not `long`), lifting as they go. */
export function scarf(s: Skeleton, ink: string, long = 11): Part[] {
  const { stream, sway } = s.pose, f = joint(s.chest, [0, 16.9, 0], 0.1);
  const wind = (y: number, w: number, d: number, tall: number): Part => ({
    shape: tube([at(0, y - tall, 0, w - 1.2, d - 1.2), at(0, y - tall * 0.5, 0, w, d), at(0, y + tall * 0.5, 0, w - 0.1, d - 0.1),
      at(0, y + tall, 0, w - 1.4, d - 1.4)].map((r) => ({ ...r, at: placed(f, r.at) })), f.x, { sides: 20 }),
    ink, group: "scarf",
    paint: creased([[0.12, 0.2, 0.32, 0.75, 0.03, -0.9], [0.38, 0.1, 0.25, 0.6, 0.025, -0.8], [0.7, 0.2, 0.8, 0.8, 0.03, -0.8]]),
  });
  const tail = (x: number, len: number, by: number): Part => {
    const pts: Ring[] = [0, 0.35, 0.7, 1].map((t) => ({
      at: placed(f, [x + sway * t * 1.6, 0.4 - len * t * (1 - 0.55 * stream) - t * t * 0.5 + stream * Math.sin(t * 4 + sway * 2) * 1.5, -4.2 - 1.2 * t - stream * len * 0.85 * t]),
      w: 1.5 + t * 0.7, d: 0.5,
    }));
    return { shape: tube(pts, f.x, { sides: 10, square: 3 }), ink, bias: by, group: "scarftail", paint: creased([[0.72, 0.2, 0.76, 1, 0.05, -0.8]]) };
  };
  return [wind(1.4, 5.2, 5, 1.9), wind(-0.9, 6.7, 6, 1.9), ...(long > 0 ? [tail(1.8, long, 0), tail(-0.6, long * 0.78, -0.3)] : [])];
}

/** A cloak from the shoulders, open in front: `drop` long from the neck, `round` how far it comes to the front (0 to 1),
 * `lift` how readily it lies over what's under it: a short cape leaves the arms in front. */
export function cloak(s: Skeleton, ink: string, drop: number, round: number, trim?: string, lift = 1.5): Part[] {
  const { stream, sway } = s.pose, gap = 0.25 * (1 - round), arc: Ring["arc"] = [0.25 + gap, 1.25 - gap];
  const ring = (t: number, more = 0): Ring => {
    const y = 16.8 - t * drop, flow = Math.max(0, t - 0.25), wide = t < 0.12 ? 5 + t * 40 : 9.8 + t * 3.4;
    return at(sway * flow * 1.6, y, -0.4 - stream * flow * flow * 13, wide + more, Math.min(wide * 0.62, 7) + more,
      Math.min(wide * 0.8, 9.4) + stream * flow * 2 + more, arc);
  };
  const folds: Crease[] = [0.44, 0.53, 0.61, 0.7, 0.78, 0.87, 0.96, 1.06].map((u, i) => [u, 0.22 + (i % 3) * 0.12, u + 0.01, 1, 0.014, -1]);
  const lit: Crease[] = [0.48, 0.65, 0.82, 1.01].map((u) => [u, 0.3, u + 0.01, 0.95, 0.012, 0.6]);
  const steps = [1, 0.7, 0.45, 0.25, 0.12, 0.05, 0].map((t) => ring(t));
  const parts: Part[] = [{ shape: tube(steps.map((r) => ({ ...r, at: placed(s.chest, r.at) })), s.chest.x, { sides: 40, smooth: 2 }), ink, group: "cloak", lift, paint: hanging(creased([...folds, ...lit])) }];
  if (trim) parts.push({
    shape: tube([ring(1.005, 0.25), ring(0.955, 0.25)].map((r) => ({ ...r, at: placed(s.chest, r.at) })), s.chest.x, { sides: 40, smooth: 1 }), ink: trim, group: "cloak", lift: lift + 0.3, weight: 1.2,
  });
  return parts;
}

/** A ruff of fur over the shoulders, in tufts. */
export function furCollar(s: Skeleton, ink: string): Part[] {
  return Array.from({ length: 13 }, (_, i): Part => {
    const a = (i / 13) * Math.PI * 2 + 0.24, c = Math.cos(a), n = Math.sin(a), low = i % 2 ? 9.6 : 10.8;
    return {
      shape: tube([[17.8, 3.4, 3.2], [16.6, 6.4, 5.2], [13.6, 9.4, 6.4], [low, 9.9, 6.6]].map(([y, w, d], j) =>
        ({ at: placed(s.chest, [c * w!, y!, n * d! - 0.2]), w: [1.6, 2.6, 2.7, 0][j]!, d: [1.2, 1.7, 1.5, 0][j]! })),
      [-n, 0, c], { sides: 8 }),
      ink, group: "fur", seam: true, bias: [0.15, -0.1, 0.05][i % 3]!, lift: 1.2, form: 0.8,
    };
  });
}

/** A standing collar, open at the throat. */
export const collar = (s: Skeleton, ink: string, tall = 3.4, bias = 0): Part => ({
  shape: tube([at(0, 15.6, -0.2, 4.9, 4, 4, [0.3, 1.2]), at(0, 17, -0.4, 4.2, 3.9, 3.8, [0.31, 1.19]), at(0, 16.2 + tall, -0.6, 4.6, 4.3, 4.3, [0.34, 1.16])]
    .map((r) => ({ ...r, at: placed(s.chest, r.at) })), s.chest.x, { sides: 20, smooth: 2 }), ink, bias, lift: 0.4,
});

/** A hanging cloth in front or behind, below the belt: a tabard's skirt, a sash's ends. */
export function flap(s: Skeleton, ink: string, front: boolean, wide: number, drop: number, x = 0, trim?: string): Part[] {
  const m = front ? 1 : -1, knee = front ? Math.max(0, s.legs[0].mid[2], s.legs[1].mid[2]) : 0;
  const { stream, sway } = s.pose, z = (t: number) => m * (5.2 + t * 0.8) + (front ? knee * 0.55 * t : -stream * t * 4.5);
  const ring = (t: number): Ring => at(x + sway * t, 3.4 - t * drop, z(t), wide * (1 + t * 0.12), 0.5);
  const hung = (from: number, to: number, ofInk: string, more: number): Part => ({
    shape: tube([0, 0.33, 0.66, 1].map((k) => { const r = ring(from + (to - from) * k); return { ...r, w: r.w + more, at: placed(s.hips, r.at) }; }), s.hips.x, { square: 5, sides: 16, smooth: 1 }),
    ink: ofInk, lift: 2.8 + more, group: "flap", paint: creased([[0.17, 0.15, 0.15, 1, 0.02, -0.9], [0.36, 0.3, 0.37, 1, 0.02, -0.9], [0.67, 0.2, 0.66, 1, 0.02, -0.9], [0.86, 0.3, 0.87, 1, 0.02, -0.9]]),
  });
  return [hung(0, 1, ink, 0), ...(trim ? [{ ...hung(0.86, 1.02, trim, 0.3), weight: 1.2 }] : [])];
}

/** Cloth wound round a limb: bands with a shade between. */
export const wraps = (limb: Limb, side: V3, from: number, to: number, wide: number, ink: string): Part => ({
  shape: along(limb, [[from, wide], [(from + to) / 2, wide * 0.96], [to, wide * 0.88]], side), ink,
  paint: (u, v) => (((v * 4.2 + Math.sin(u * 2 * Math.PI) * 0.35) % 1) + 1) % 1 < 0.24 ? -1 : 0,
});
