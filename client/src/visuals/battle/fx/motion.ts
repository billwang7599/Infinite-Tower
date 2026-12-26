import type { Vec3 } from "@infinite-tower/shared";

/**
 * One card's life, the maths only (cards.ts draws it). A card grows or shrinks from `fromM` to `toM` with an ease
 * out, fades over its last part, flies with gravity, and may home in on a point (essence to its taker).
 */
export interface CardMotion {
  pos: { x: number; y: number; z: number };
  vel: { x: number; y: number; z: number };
  gravityMps2: number;
  ageS: number;
  lifeS: number;
  /** Seconds before it shows (a homing mote waits its turn). */
  delayS: number;
  fromM: number;
  toM: number;
  alpha: number;
  /** Homes on this (m) from `start`, rising in an arc, arriving as its life ends. */
  home: Vec3 | null;
  start: Vec3 | null;
  /** A floor it doesn't fall through (m), or none. */
  floorY: number | null;
}

/** How high a homing mote's arc rises (m); its `vel` (x, z) is its sideways swing (m). */
const HOME_ARC_M = 0.6;

/** The share of its size change done at `t` (0..1): fast at first, settling. */
export const easeOut = (t: number): number => 1 - (1 - t) ** 3;

export const cardSizeM = (c: CardMotion): number => {
  const t = Math.min(1, Math.max(0, c.ageS / c.lifeS));
  return c.fromM + (c.toM - c.fromM) * easeOut(t);
};

/** Full for its first part, then fading out to nothing at its end; nothing before its delay is up. */
export function cardAlpha(c: CardMotion): number {
  if (c.ageS < 0) return 0;
  const t = Math.min(1, c.ageS / c.lifeS);
  return c.alpha * (t < 0.35 ? 1 : (1 - (t - 0.35) / 0.65) ** 1.5);
}

/** Moves it on by `dtS`; false once its life is over. */
export function stepCard(c: CardMotion, dtS: number): boolean {
  if (c.delayS > 0) {
    c.delayS -= dtS;
    c.ageS = c.delayS > 0 ? -1 : 0;
    return true;
  }
  c.ageS += dtS;
  if (c.ageS >= c.lifeS) return false;
  if (c.home && c.start) {
    const t = c.ageS / c.lifeS, k = t * t * (3 - 2 * t), { start, home } = c;
    c.pos.x = start.x + (home.x - start.x) * k + c.vel.x * Math.sin(Math.PI * t);
    c.pos.y = start.y + (home.y - start.y) * k + HOME_ARC_M * Math.sin(Math.PI * t);
    c.pos.z = start.z + (home.z - start.z) * k + c.vel.z * Math.sin(Math.PI * t);
    return true;
  }
  c.vel.y += c.gravityMps2 * dtS;
  c.pos.x += c.vel.x * dtS;
  c.pos.y += c.vel.y * dtS;
  c.pos.z += c.vel.z * dtS;
  if (c.floorY !== null && c.pos.y < c.floorY) {
    c.pos.y = c.floorY;
    c.vel.y = 0;
    c.vel.x *= 0.6;
    c.vel.z *= 0.6;
  }
  return true;
}

/** `count` directions spread evenly round `axis`-ish, each tipped up a little; `rand` in 0..1. */
export function fanOut(count: number, rand: () => number, around: Vec3 | null): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / Math.max(1, count)) * Math.PI * 2 + rand() * 0.8, up = 0.3 + rand() * 0.7;
    let x = Math.cos(a), z = Math.sin(a);
    if (around) {
      x = x * 0.5 + around.x;
      z = z * 0.5 + around.z;
    }
    const l = Math.hypot(x, up, z) || 1;
    out.push({ x: x / l, y: up / l, z: z / l });
  }
  return out;
}
