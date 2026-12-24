import { clamp, smoothstep, wrapAngle, type Vec3 } from "@infinite-tower/shared";
import { EDGE_FRAMING } from "./wallEdge.js";

/**
 * Aiming (a drawn bow, a chant) with your back to the arena's wall: there's no room behind you for the aim's view over
 * your shoulder, so the eye stays beside you along the wall, as the view does when you're not aiming (wallEdge.ts), and
 * looks down the crosshair at the locked foe from there, you on screen beside it. Only from far enough along the wall do
 * you and the foe both fit with the crosshair on it: the eye stands `sidePerFoe` times the foe's distance out, at least
 * the beside view's own, at most `mostSideM` (a giant's `giantMostSideM`), `heightM` over the floor. The distance it goes by comes in at most
 * `reachInMPerSec` (it goes out at once), so a foe's footwork in and out doesn't slide the eye back and forth. The
 * crosshair is put on the foe `foeAimShare` of the way up its body. Where you'd still not fit, the view widens, at most
 * to EDGE_FRAMING's widest, at most `fovMostRadPerSec`; past what that can fit (a foe far across the arena: no eye inside
 * the wall can show you both), widening would only shrink the foe, so it narrows back to the aim's own over `giveUpRad`.
 */
export const WALL_AIM = {
  sidePerFoe: 1.3, mostSideM: 4.5, giantMostSideM: 6, heightM: 1.8, reachInMPerSec: 0.25, foeAimShare: 0.6, fovMostRadPerSec: 0.6,
  /** Round the edge of the frame, kept clear when fitting you in. */
  marginRad: 5 * (Math.PI / 180), giveUpRad: 20 * (Math.PI / 180),
} as const;

/** How far out along the wall the eye stands aiming, from the beside view's own `nearSideM` and the foe's distance. */
export const wallAimSide = (nearSideM: number, reachM: number, giant = false): number =>
  Math.max(nearSideM, Math.min(WALL_AIM.sidePerFoe * reachM, giant ? WALL_AIM.giantMostSideM : WALL_AIM.mostSideM));

/** The foe's distance the aim goes by: out at once, back in slowly. */
export function heldReach(held: number | null, reachM: number, fresh: boolean, dt: number): number {
  if (fresh || held === null) return reachM;
  return Math.max(reachM, held - WALL_AIM.reachInMPerSec * dt);
}

const wayOf = (yaw: number, elev: number): Vec3 => ({
  x: Math.sin(yaw) * Math.cos(elev), y: Math.sin(elev), z: Math.cos(yaw) * Math.cos(elev),
});
const yawTo = (d: Vec3) => Math.atan2(d.x, d.z);
const elevTo = (d: Vec3) => Math.atan2(d.y, Math.hypot(d.x, d.z));

/**
 * The aim's look from `eye`: the way the aim looks from the view behind you (`dir`), turned `share` of the way so that
 * whatever you've turned off the foe there (from `refYaw` and `refElev`, the way it looks with the crosshair on the foe
 * there) you're turned off it here as much, from the way from `eye` to `foeAim`: unturned, the crosshair is on it.
 */
export function wallAimWay(eye: Vec3, dir: Vec3, foeAim: Vec3, refYaw: number, refElev: number, share: number): Vec3 {
  const to = { x: foeAim.x - eye.x, y: foeAim.y - eye.y, z: foeAim.z - eye.z };
  const yaw = yawTo(dir) + share * wrapAngle(yawTo(to) - refYaw);
  const elev = elevTo(dir) + share * (elevTo(to) - refElev);
  return wayOf(yaw, clamp(elev, -1.4, 1.4));
}

/**
 * The width (vertical, radians) that fits `points` round the look from `eye` at `foeAim`, at least `minFov`, at most
 * EDGE_FRAMING's widest; past that, back toward `minFov` (WALL_AIM.giveUpRad). One behind the eye can't be fitted.
 */
export function wallAimFov(eye: Vec3, foeAim: Vec3, points: readonly Vec3[], minFov: number): number {
  const to = { x: foeAim.x - eye.x, y: foeAim.y - eye.y, z: foeAim.z - eye.z }, n = Math.hypot(to.x, to.y, to.z) || 1;
  const fw = { x: to.x / n, y: to.y / n, z: to.z / n }, rl = Math.hypot(fw.x, fw.z) || 1;
  const right = { x: fw.z / rl, y: 0, z: -fw.x / rl };
  const up = { x: right.z * fw.y - right.y * fw.z, y: right.x * fw.z - right.z * fw.x, z: right.y * fw.x - right.x * fw.y };
  const most = Math.max(minFov, EDGE_FRAMING.mostFovRad);
  let fov = minFov;
  for (const p of points) {
    const d = { x: p.x - eye.x, y: p.y - eye.y, z: p.z - eye.z };
    const depth = d.x * fw.x + d.y * fw.y + d.z * fw.z;
    if (depth <= 1e-3) return minFov;
    const across = Math.atan(Math.abs(d.x * right.x + d.z * right.z) / depth) + WALL_AIM.marginRad;
    const tall = Math.atan(Math.abs(d.x * up.x + d.y * up.y + d.z * up.z) / depth) + WALL_AIM.marginRad;
    const acrossFov = across >= Math.PI / 2 ? Math.PI : 2 * Math.atan(Math.tan(across) / EDGE_FRAMING.aspect);
    fov = Math.max(fov, acrossFov, 2 * tall);
  }
  if (fov <= most) return fov;
  return most + (minFov - most) * smoothstep(most, most + WALL_AIM.giveUpRad, fov);
}

/** The aim's width eased toward `goal` at a capped pace; it starts where it goes. */
export function easeFov(was: number | null, goal: number, fresh: boolean, dt: number): number {
  if (fresh || was === null) return goal;
  const most = WALL_AIM.fovMostRadPerSec * dt;
  return was + clamp(goal - was, -most, most);
}
