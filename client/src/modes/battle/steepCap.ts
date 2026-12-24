import { smoothstep, type Vec3 } from "@infinite-tower/shared";

/**
 * The fight's view is For Honor's, behind you at shoulder height. Swinging over you at the arena's wall (the eye swaps
 * to your other side, and with no room behind you it goes over you), the framing tilted down until it looked almost
 * straight down. The look tilts down at most `mostDownRad`; whatever that leaves off the frame of you and the foe, the
 * view widens to keep in (up to `mostFovRad`); where even that can't hold them, the tilt gives way just as far as it
 * must (no further than the framing asked), so the cap never loses you or the foe that the framing kept.
 *
 * It never jumps: a point counts as much as it stood inside the framing's own frame (none at the edge, all
 * `marginRad` in), the widening comes in over the cap's first `easeInRad` of tilt, and the width changes at most
 * `fovRadPerSec` (capViewEased); where it can't widen that fast, the tilt gives way instead.
 */
export const STEEP_CAP = {
  mostDownRad: 55 * (Math.PI / 180), mostFovRad: 92 * (Math.PI / 180), marginRad: 6 * (Math.PI / 180), aspect: 16 / 9,
  easeInRad: 5 * (Math.PI / 180), fovRadPerSec: 85 * (Math.PI / 180),
} as const;

/** How far the look from `eye` at `at` tilts down (radians). */
export const downOf = (eye: Vec3, at: Vec3) => Math.atan2(eye.y - at.y, Math.hypot(at.x - eye.x, at.z - eye.z));

/** `at` raised (in place) so the look from `eye` tilts down at most `mostDownRad`. */
function capTilt(eye: Vec3, at: Vec3, mostDownRad: number): void {
  const dx = at.x - eye.x, dy = at.y - eye.y, dz = at.z - eye.z, flat = Math.hypot(dx, dz), reach = Math.hypot(flat, dy);
  if (reach < 1e-6 || Math.atan2(-dy, flat) <= mostDownRad) return;
  const wx = flat > 1e-6 ? dx / flat : 0, wz = flat > 1e-6 ? dz / flat : 0, across = reach * Math.cos(mostDownRad);
  Object.assign(at, { x: eye.x + wx * across, y: eye.y - reach * Math.sin(mostDownRad), z: eye.z + wz * across });
}

/**
 * How far off the middle of a 16:9 view from `eye` at `at` each point sits (radians, half a width at the frame's edge):
 * the larger of up and across (over the aspect). Behind the eye it goes past 90°, so it never jumps.
 */
export function offMiddle(eye: Vec3, at: Vec3, points: readonly Vec3[]): number[] {
  const fx = at.x - eye.x, fy = at.y - eye.y, fz = at.z - eye.z, fl = Math.max(1e-6, Math.hypot(fx, fy, fz));
  const f = { x: fx / fl, y: fy / fl, z: fz / fl }, rl = Math.max(1e-6, Math.hypot(f.x, f.z));
  const r = { x: f.z / rl, z: -f.x / rl }, u = { x: -r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y };
  return points.map((p) => {
    const d = { x: p.x - eye.x, y: p.y - eye.y, z: p.z - eye.z }, depth = d.x * f.x + d.y * f.y + d.z * f.z;
    const up = Math.abs(d.x * u.x + d.y * u.y + d.z * u.z), side = Math.abs(d.x * r.x + d.z * r.z);
    return Math.max(Math.atan2(up, depth), Math.atan2(side / STEEP_CAP.aspect, depth));
  });
}

/**
 * The look and width with the tilt capped (in place on `at`), giving way to keep `points` as the framing had them,
 * the view widening to at most `mostFovRad`.
 */
export function capView(eye: Vec3, at: Vec3, fovRad: number, points: readonly Vec3[], mostFovRad: number = STEEP_CAP.mostFovRad): number {
  const was = downOf(eye, at), { mostDownRad, marginRad } = STEEP_CAP;
  if (was <= mostDownRad) return fovRad;
  const original = { ...at }, half = fovRad / 2, most = Math.max(mostFovRad, fovRad);
  const weights = offMiddle(eye, at, points).map((off) => smoothstep(0, marginRad, half - off));
  const width = (down: number) => {
    Object.assign(at, original);
    capTilt(eye, at, down);
    const offs = offMiddle(eye, at, points);
    return 2 * weights.reduce((h, w, i) => (w > 0 ? Math.max(h, half + (offs[i]! + marginRad - half) * w) : h), half);
  };
  // The least tilt (by halves, between the cap and the framing's own) whose width holds them.
  let lo = mostDownRad, hi = was;
  if (width(lo) <= most) hi = lo;
  else for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) / 2;
    if (width(mid) <= most) hi = mid;
    else lo = mid;
  }
  const fov = Math.min(most, width(hi));
  return fovRad + (fov - fovRad) * smoothstep(0, STEEP_CAP.easeInRad, was - mostDownRad);
}

/**
 * `capView` with the width changing at most `fovRadPerSec` from `lastFovRad` (the width shown last; null on a new
 * fight): where it can't widen fast enough, the tilt gives way instead (toward the framing's own), and letting go it
 * narrows back at that pace, so neither ever jumps.
 */
export function capViewEased(eye: Vec3, at: Vec3, fovRad: number, points: readonly Vec3[], lastFovRad: number | null, dt: number): number {
  if (lastFovRad === null) return capView(eye, at, fovRad, points);
  const step = STEEP_CAP.fovRadPerSec * dt;
  return Math.max(capView(eye, at, fovRad, points, Math.min(STEEP_CAP.mostFovRad, lastFovRad + step)), lastFovRad - step);
}
