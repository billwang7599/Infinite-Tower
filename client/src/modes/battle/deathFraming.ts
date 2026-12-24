import { smoothstep, type Vec3 } from "@infinite-tower/shared";
import { alongBody, lyingMiddle, lyingSpots, type Lying } from "./fallenBody.js";
import { standsBackM } from "./foeShape.js";
import { GIANT_HEIGHT_M } from "./giantView.js";

/**
 * Where the death view (deathView.ts) stands: a few metres off the fallen fighter and a little raised, from the side
 * nearest where the eye already is that sees them past everyone standing, the killer in the picture and the eye inside
 * the arena. Only where the eye goes; the killer stays wherever the fight left it.
 */
export const DEATH_FRAMING = {
  /** As near as the killer still fits the picture, `farCost` for standing at the further one. */
  distancesM: [2.6, 3.2], giantDistanceM: 5, leastM: 2.3, heightM: 1.8, farCost: 0.1,
  /** Where no side is clear at that height (the killer over the body), from higher up. */
  highM: 2.9,
  stepRad: 10 * (Math.PI / 180), fovRad: 62 * (Math.PI / 180), giantFovRad: 76 * (Math.PI / 180),
  /** Looking along the body from its feet the pack hides the head: side on, the whole of it reads. */
  alongCost: 0.5,
  /** A side counts as clear with no more than this hidden. */
  clearShare: 0.05,
  /** You and the killer fit the picture less this at every edge (radians), as inFrame.ts keeps them. */
  marginRad: 8 * (Math.PI / 180), aspect: 16 / 9,
} as const;

/** Someone standing: feet, way they face, body radius and height. `beast`: long along its facing, unlike a person;
 * `lowHead`: its jaw on the ground, so nothing shows under it. */
export interface Standing { at: Vec3; yaw: number; radiusM: number; heightM: number; beast: boolean; lowHead?: boolean }
const isGiant = (s: Standing | null): boolean => s !== null && s.heightM > GIANT_HEIGHT_M;
/** The view's width with this killer in it: a giant's takes a wider one. */
export const fovFor = (killer: Standing | null): number => isGiant(killer) ? DEATH_FRAMING.giantFovRad : DEATH_FRAMING.fovRad;
/** `past`: of its radius, how far beyond a spot its middle must be to hide nothing of it. */
interface Disc { x: number; z: number; r: number; topM: number; underM: number; past: number }

/**
 * A beast's drawn body, tail to snout, as discs along its facing: radii ahead of its middle, radii round, and the share
 * of its height clear under it (you see your body under its head).
 */
const BEAST: readonly (readonly [number, number, number])[] =
  [[-1.6, 0.35, 0], [-0.6, 0.75, 0], [0.4, 0.75, 0], [1.2, 0.5, 0.35], [1.9, 0.3, 0.35]];
/** A giant's arms hang out past its radius. */
const GIANT_ARMS = 1.35;

function discsOf({ at, yaw, radiusM, heightM, beast, lowHead = false }: Standing, body: Vec3): Disc[] {
  if (!beast) return [{ x: at.x, z: at.z, r: radiusM * (heightM > GIANT_HEIGHT_M ? GIANT_ARMS : 1), topM: at.y + heightM, underM: at.y, past: 0.6 }];
  const way = { x: Math.sin(yaw), z: Math.cos(yaw) }, back = standsBackM(at, way, radiusM, body);
  return BEAST.map(([ahead, r, under]) => ({
    x: at.x + way.x * (ahead * radiusM - back), z: at.z + way.z * (ahead * radiusM - back), r: r * radiusM,
    topM: at.y + heightM, underM: at.y + (lowHead ? 0 : under) * heightM, past: 0,
  }));
}

/** How much of the fallen body those standing hide from the eye: 0 none, 1 all of it, each part by its weight. */
export function hiddenShare(eye: Vec3, body: Lying, standing: readonly Standing[]): number {
  const discs = standing.flatMap((s) => discsOf(s, body.at));
  let sum = 0, all = 0;
  for (const { at: p, weight } of lyingSpots(body)) {
    const lx = p.x - eye.x, lz = p.z - eye.z, len2 = Math.max(1e-9, lx * lx + lz * lz);
    let hidden = 0;
    for (const d of discs) {
      // Only what's nearer the eye than the spot: someone standing just past it, or over its near edge, hides nothing
      // (their legs are thin); a beast's trunk over it does.
      const upTo = Math.max(0, 1 - (d.past * d.r) / Math.sqrt(len2));
      const t = Math.min(upTo, Math.max(0, ((d.x - eye.x) * lx + (d.z - eye.z) * lz) / len2));
      const off = Math.hypot(d.x - eye.x - lx * t, d.z - eye.z - lz * t), line = eye.y + (p.y - eye.y) * t;
      if (line < d.topM && line >= d.underM) hidden = Math.max(hidden, 1 - smoothstep(d.r - 0.1, d.r + 0.1, off));
    }
    sum += hidden * weight;
    all += weight;
  }
  return sum / all;
}

/** One hiding the fallen body from the eye goes see-through, down to `alpha`, from this much of it hidden to that. */
export const FALLEN_THROUGH = { alpha: 0.5, fromShare: 0.15, fullShare: 0.4 } as const;
/** The alpha to draw someone at who hides this share of the fallen body: standing over it, no side would show it. */
export const fallenSeen = (share: number): number =>
  1 - (1 - FALLEN_THROUGH.alpha) * smoothstep(FALLEN_THROUGH.fromShare, FALLEN_THROUGH.fullShare, share);

/** The far corners of someone standing, to keep in the picture. */
export function standingSpots(s: Standing, body: Vec3): Vec3[] {
  return discsOf(s, body).flatMap((d) => [{ x: d.x, y: s.at.y, z: d.z }, { x: d.x, y: d.topM, z: d.z }]);
}

/** How far (radians) you and the killer spread past what the picture holds, seen from the eye. */
function overflow(eye: Vec3, body: Lying, killer: Standing): number {
  const middle = lyingMiddle(body), to = Math.atan2(middle.x - eye.x, middle.z - eye.z), across: number[] = [], up: number[] = [];
  for (const p of [...lyingSpots(body).map((s) => s.at), ...standingSpots(killer, body.at)]) {
    const flat = Math.hypot(p.x - eye.x, p.z - eye.z), a = Math.atan2(p.x - eye.x, p.z - eye.z) - to;
    across.push(Math.atan2(Math.sin(a), Math.cos(a)));
    up.push(Math.atan2(p.y - eye.y, flat));
  }
  const spread = (v: number[]) => Math.max(...v) - Math.min(...v);
  const half = fovFor(killer) / 2, { marginRad, aspect } = DEATH_FRAMING, wide = Math.atan(Math.tan(half) * aspect);
  return Math.max(0, spread(across) - 2 * (wide - marginRad)) + Math.max(0, spread(up) - 2 * (half - marginRad));
}

/** A place for the eye round the body: its way out (radians, as atan2(x, z)), how far (flat) and how high. */
export interface Perch { way: number; distM: number; upM: number }
export const perchEye = (middle: Vec3, p: Perch): Vec3 =>
  ({ x: middle.x + Math.sin(p.way) * p.distM, y: middle.y + p.upM, z: middle.z + Math.cos(p.way) * p.distM });

/** The most the eye may stand out from the body along `way` inside a circle of `clearM` round the arena's middle. */
function roomOut(body: Vec3, way: number, clearM: number): number {
  const b = body.x * Math.sin(way) + body.z * Math.cos(way), c = body.x * body.x + body.z * body.z - clearM * clearM;
  return Math.max(0, -b + Math.sqrt(Math.max(0, b * b - c)));
}

/** What's wrong with the view from a perch: the body hidden most of all, then the killer off the picture. */
export function perchFault(perch: Perch, body: Lying, killer: Standing | null, standing: readonly Standing[]): number {
  const eye = perchEye(lyingMiddle(body), perch);
  return 10 * hiddenShare(eye, body, standing) + (killer ? 2 * overflow(eye, body, killer) : 0);
}

/** What a perch costs besides the turn to it. */
export function perchCost(perch: Perch, body: Lying, killer: Standing | null, standing: readonly Standing[]): number {
  const { leastM, heightM, distancesM, farCost, alongCost } = DEATH_FRAMING;
  return perchFault(perch, body, killer, standing)
    + 2 * Math.max(0, leastM - perch.distM) + 0.5 * Math.max(0, perch.upM - heightM)
    + alongCost * alongBody(body, perch.way) ** 2 + (isGiant(killer) || perch.distM <= distancesM[0] ? 0 : farCost);
}

/** The best perch round the body, preferring the least turn from `fromWay`. */
export function choosePerch(
  body: Lying, killer: Standing | null, standing: readonly Standing[], fromWay: number, clearM: number,
): Perch {
  const f = DEATH_FRAMING, giant = isGiant(killer), middle = lyingMiddle(body);
  let best: Perch | null = null, bestCost = Infinity;
  for (let i = 0; i <= Math.round(Math.PI / f.stepRad); i++) {
    for (const side of i === 0 ? [1] : [1, -1]) {
      const turn = i * f.stepRad, way = fromWay + side * turn;
      const roomM = roomOut(middle, way, clearM);
      for (const offM of giant ? [f.giantDistanceM] : f.distancesM) for (const upM of [f.heightM, f.highM]) {
        const perch = { way, distM: Math.min(offM, roomM), upM }, cost = perchCost(perch, body, killer, standing) + 0.6 * (turn / Math.PI);
        if (cost < bestCost - 1e-9) [best, bestCost] = [perch, cost];
      }
    }
  }
  return best!;
}
