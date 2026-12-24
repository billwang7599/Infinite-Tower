import type { Vec3 } from "@infinite-tower/shared";

/**
 * The fight's view is For Honor's, behind you at shoulder height. Swinging over you at the arena's wall (the eye swaps
 * to your other side, and with no room behind you it goes over you), the framing tilted down until it looked almost
 * straight down. The look tilts down at most `mostDownRad`; whatever that leaves off the frame of you and the foe, the
 * view widens to keep in (up to `mostFovRad`); where even that can't hold them, the tilt gives way just as far as it
 * must (no further than the framing asked), so the cap never loses you or the foe that the framing kept.
 */
export const STEEP_CAP = {
  mostDownRad: 55 * (Math.PI / 180), mostFovRad: 92 * (Math.PI / 180), marginRad: 6 * (Math.PI / 180), aspect: 16 / 9,
} as const;

/** `at` raised (in place) so the look from `eye` tilts down at most `mostDownRad`; true if it had to. */
export function capTilt(eye: Vec3, at: Vec3, mostDownRad: number): boolean {
  const dx = at.x - eye.x, dy = at.y - eye.y, dz = at.z - eye.z, flat = Math.hypot(dx, dz), reach = Math.hypot(flat, dy);
  if (reach < 1e-6 || Math.atan2(-dy, flat) <= mostDownRad) return false;
  const wx = flat > 1e-6 ? dx / flat : 0, wz = flat > 1e-6 ? dz / flat : 0, across = reach * Math.cos(mostDownRad);
  Object.assign(at, { x: eye.x + wx * across, y: eye.y - reach * Math.sin(mostDownRad), z: eye.z + wz * across });
  return true;
}

/** The look and width with the tilt capped (in place on `at`), as `capTilt` and `fovToFit`, giving way to keep `points`. */
export function capView(eye: Vec3, at: Vec3, fovRad: number, points: readonly Vec3[]): number {
  const dx = at.x - eye.x, dy = at.y - eye.y, dz = at.z - eye.z, was = Math.atan2(-dy, Math.hypot(dx, dz));
  if (was <= STEEP_CAP.mostDownRad) return fovRad;
  const original = { ...at }, fits = (down: number) => {
    Object.assign(at, original);
    capTilt(eye, at, down);
    return fovToFit(eye, at, fovRad, points);
  };
  if (Number.isFinite(fits(STEEP_CAP.mostDownRad))) return fits(STEEP_CAP.mostDownRad);
  // The least tilt that fits them, by halves between the cap and the framing's own (which fits them, or the cap's no use).
  let lo = STEEP_CAP.mostDownRad, hi = was;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (Number.isFinite(fits(mid))) hi = mid;
    else lo = mid;
  }
  const fov = fits(hi);
  return Number.isFinite(fov) ? fov : (Object.assign(at, original), fovRad);
}

/**
 * The width (vertical, radians) at least `fovRad` that has every point that's on the frame looking from `eye` at `at`
 * within it; Infinity where `mostFovRad` can't. Points off the frame already (as the framing left them) don't count.
 */
export function fovToFit(eye: Vec3, at: Vec3, fovRad: number, points: readonly Vec3[]): number {
  const fx = at.x - eye.x, fy = at.y - eye.y, fz = at.z - eye.z, fl = Math.hypot(fx, fy, fz);
  if (fl < 1e-6) return fovRad;
  const f = { x: fx / fl, y: fy / fl, z: fz / fl }, rl = Math.max(1e-6, Math.hypot(f.x, f.z));
  const r = { x: f.z / rl, z: -f.x / rl }, u = { x: -r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y };
  let half = fovRad / 2;
  for (const p of points) {
    const d = { x: p.x - eye.x, y: p.y - eye.y, z: p.z - eye.z }, depth = d.x * f.x + d.y * f.y + d.z * f.z;
    if (depth < 1e-3) return Infinity;
    const up = Math.abs(d.x * u.x + d.y * u.y + d.z * u.z) / depth, side = Math.abs(d.x * r.x + d.z * r.z) / depth;
    const need = Math.max(Math.atan(up), Math.atan(side / STEEP_CAP.aspect)) + STEEP_CAP.marginRad;
    half = Math.max(half, need);
  }
  return 2 * half <= STEEP_CAP.mostFovRad ? 2 * half : Infinity;
}

/** Whether `p` is within a frame `fovRad` high (16:9) looking from `eye` at `at`. */
export function onFrameNow(eye: Vec3, at: Vec3, fovRad: number, p: Vec3): boolean {
  const fx = at.x - eye.x, fy = at.y - eye.y, fz = at.z - eye.z, fl = Math.hypot(fx, fy, fz);
  if (fl < 1e-6) return false;
  const f = { x: fx / fl, y: fy / fl, z: fz / fl }, rl = Math.max(1e-6, Math.hypot(f.x, f.z));
  const r = { x: f.z / rl, z: -f.x / rl }, u = { x: -r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y };
  const d = { x: p.x - eye.x, y: p.y - eye.y, z: p.z - eye.z }, depth = d.x * f.x + d.y * f.y + d.z * f.z;
  if (depth < 1e-3) return false;
  const t = Math.tan(fovRad / 2);
  return Math.abs(d.x * u.x + d.y * u.y + d.z * u.z) / depth <= t && Math.abs(d.x * r.x + d.z * r.z) / depth <= t * STEEP_CAP.aspect;
}
