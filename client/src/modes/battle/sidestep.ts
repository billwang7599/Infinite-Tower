import { wrapAngle, type Vec3 } from "@infinite-tower/shared";

/**
 * The close view's sidestep (camera.ts). Locked, when the turn can't keep up (a wolf darting in round you swings the
 * way to it past the turn cap): with the view trailing its goal (its circling lead included) by over `lagFromRad`
 * the way that brings the foe in behind your head, and the foe within `wantRad` of your middle on screen, the eye steps out to your right, its look
 * point with it so the view doesn't turn, as far as keeps the foe that far clear, at most `mostM`. It steps out at
 * `outMPerSec` and back at `backRate` (see dampFactor); in a dodge or an aim it steps back at `outMPerSec`; never in
 * first person.
 */
export const SIDESTEP = {
  wantRad: 10 * (Math.PI / 180), lagFromRad: 4 * (Math.PI / 180), mostM: 1, outMPerSec: 6, backRate: 4,
} as const;

/**
 * How far right (m) the eye, now `nowM` stepped out, must step in all so the foe, beyond you, sits `SIDESTEP.wantRad`
 * right of you on screen; 0 with it clear unstepped, behind you, or plainly on your left (the turn brings that round).
 */
export function sidestepNeed(eye: Vec3, me: Vec3, foe: Vec3, yaw: number, nowM: number): number {
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  if ((foe.x - me.x) * fx + (foe.z - me.z) * fz <= 0) return 0;
  const gapAt = (m: number) => {
    const ex = eye.x + fz * (m - nowM), ez = eye.z - fx * (m - nowM);
    return wrapAngle(Math.atan2(foe.x - ex, foe.z - ez) - Math.atan2(me.x - ex, me.z - ez));
  };
  const unstepped = gapAt(0);
  if (unstepped >= SIDESTEP.wantRad || unstepped <= -SIDESTEP.wantRad / 2) return 0;
  if (gapAt(SIDESTEP.mostM) < SIDESTEP.wantRad) return SIDESTEP.mostM;
  // Stepping right moves the foe right of you, steadily: halve the way to the least step that clears it.
  let lo = 0, hi: number = SIDESTEP.mostM;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    if (gapAt(mid) >= SIDESTEP.wantRad) hi = mid;
    else lo = mid;
  }
  return hi;
}
