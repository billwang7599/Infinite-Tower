import { clamp, dampFactor, smoothstep, type Vec3 } from "@infinite-tower/shared";
import { offMiddle, STEEP_CAP } from "./steepCap.js";

/**
 * Looking steeply down by the arena's wall (the eye swinging up over you as the foe goes round you), the framing can
 * spin round fast, and the steep cap, holding the tilt shallower, makes the same spin show more. There the look turns
 * at most `lookRadPerSec`, by time, so it's the same at any frame rate; but never so far behind that you or the foe
 * leave the frame: past that it turns only as far as keeping them needs. A point counts as much as it stands inside
 * the goal's frame (none at its edge, all `STEEP_CAP.marginRad` in, so nothing jumps): one that counts in whole is
 * kept that margin in, one that counts in part may stand up to `looseRad` (times the part it doesn't count) outside.
 * The framing's own tilt brings the easing in (none at `fromRad` down, all at `fullRad`); it stays `holdTime` after
 * the steep look ends, and the limit loosens as it fades (over its share); but a look still trailing the goal catches
 * up at most four times the limit (over `trailingShare`) or `catchUpRate` (see dampFactor) of the gap, never at once;
 * caught up, it's the framing's own again.
 */
export const STEEP_EASE = {
  fromRad: 20 * (Math.PI / 180), fullRad: 45 * (Math.PI / 180), holdTime: 0.2, looseRad: 20 * (Math.PI / 180),
  lookRadPerSec: 240 * (Math.PI / 180), catchUpRate: 8, trailingShare: 0.25,
} as const;

/** The look shown last, how far into the easing (0 to 1), and whether the look still trails the goal. */
export interface SteepEase { look: Vec3 | null; share: number; trails: boolean }
export const newSteepEase = (): SteepEase => ({ look: null, share: 0, trails: false });

/**
 * The look from `eye` at `at` (moved in place) brought at most the frame's limit from where it was shown last, keeping
 * `points` (you and the foe) on a frame `fovRad` high as the goal has them; `downRad` is the framing's own tilt.
 */
export function easeLook(ease: SteepEase, eye: Vec3, at: Vec3, fovRad: number, points: readonly Vec3[],
  downRad: number, fresh: boolean, dt: number): void {
  const d = { x: at.x - eye.x, y: at.y - eye.y, z: at.z - eye.z }, reach = Math.hypot(d.x, d.y, d.z);
  const goal = { x: d.x / reach, y: d.y / reach, z: d.z / reach }, steep = smoothstep(STEEP_EASE.fromRad, STEEP_EASE.fullRad, downRad);
  ease.share = fresh ? steep : Math.max(steep, ease.share - dt / STEEP_EASE.holdTime);
  const last = ease.look, limit = STEEP_EASE.lookRadPerSec * dt, turned = last && angleOf(last, goal), trails = ease.trails;
  ease.look = goal;
  ease.trails = false;
  if (fresh || last === null || turned === null || turned <= limit || reach < 1e-6 || (ease.share <= 0 && !trails)) return;
  // The limit loosens as the easing fades; trailing, no further than `trailingShare` of it, or catching up
  // `catchUpRate` of the gap, so a look that trails never snaps to the goal as the easing ends.
  const catchUp = limit + (turned - limit) * dampFactor(STEEP_EASE.catchUpRate, dt);
  const most = trails ? Math.max(limit / Math.max(ease.share, STEEP_EASE.trailingShare), catchUp) : limit / ease.share;
  // How far in from the frame's edge each point must stand (a margin), or may stand out past it (slack).
  const { marginRad } = STEEP_CAP, half = fovRad / 2;
  const slack = offMiddle(eye, at, points).map((off) => {
    const w = smoothstep(0, marginRad, half - off);
    return STEEP_EASE.looseRad * (1 - w) - marginRad * w;
  });
  const pointAt = (look: Vec3) => ({ x: eye.x + look.x * reach, y: eye.y + look.y * reach, z: eye.z + look.z * reach });
  const keeps = (share: number) => offMiddle(eye, pointAt(along(last, goal, share)), points).every((off, i) => off - slack[i]! <= half);
  // The least share of the way to the goal, past the frame's limit, that keeps them (the goal itself does).
  let lo = most / turned, hi = 1;
  if (keeps(lo)) hi = lo;
  else for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    if (keeps(mid)) hi = mid;
    else lo = mid;
  }
  ease.look = along(last, goal, hi);
  ease.trails = hi < 1;
  Object.assign(at, pointAt(ease.look));
}

const angleOf = (a: Vec3, b: Vec3) => Math.acos(clamp(a.x * b.x + a.y * b.y + a.z * b.z, -1, 1));

/** The unit way `share` of the way along the arc from `from` to `to`. */
function along(from: Vec3, to: Vec3, share: number): Vec3 {
  const angle = angleOf(from, to), sa = Math.sin(angle);
  if (share >= 1 || sa < 1e-6) return to;
  const ka = Math.sin((1 - share) * angle) / sa, kb = Math.sin(share * angle) / sa;
  const x = from.x * ka + to.x * kb, y = from.y * ka + to.y * kb, z = from.z * ka + to.z * kb, n = Math.hypot(x, y, z);
  return { x: x / n, y: y / n, z: z / n };
}
