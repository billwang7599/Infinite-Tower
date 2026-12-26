import { clamp, type Vec3 } from "@infinite-tower/shared";

/**
 * The close view's last word on its look: your own head and shoulders never leave the frame. Wherever the framing has
 * put the look (behind you, beside you at the arena's edge, blending between the two, craned over a giant), if one of
 * them would be off the frame the look turns or tilts just as far as it must to bring it back in, and keeps the foe
 * in as well where both fit; with all of them in it's left exactly as it was. Only the camera's look: never where you
 * face, aim or strike.
 */
export const IN_FRAME = {
  /** Kept this far (radians) in from the frame's edges. */
  marginRad: 8 * (Math.PI / 180),
  /** Never tilted further up or down than this (radians): straight down, which way the frame faces means nothing. */
  mostPitchRad: 86 * (Math.PI / 180),
  /** The widest a screen sees. */
  aspect: 16 / 9,
} as const;

interface Angles { across: number; tilt: number }

/** `points` as angles off the look from `eye` along `yaw` and `pitch`: right and up of it (radians). */
function anglesOf(eye: Vec3, points: readonly Vec3[], yaw: number, pitch: number): Angles[] {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  return points.map((p) => {
    const x = p.x - eye.x, y = p.y - eye.y, z = p.z - eye.z;
    const right = x * cy - z * sy, flatAhead = x * sy + z * cy;
    const ahead = flatAhead * cp + y * sp, up = y * cp - flatAhead * sp;
    return { across: Math.atan2(right, ahead), tilt: Math.atan2(up, ahead) };
  });
}

/** The least shift (radians) that brings every value within ±half; null where they spread wider than that. */
function shiftInto(values: readonly number[], half: number): number | null {
  if (values.length === 0) return 0;
  const lo = Math.min(...values), hi = Math.max(...values);
  if (hi - lo > 2 * half) return null;
  return clamp(0, hi - half, lo + half);
}

/** The least shift that brings `mine` in, and `theirs` too if they fit with it; mine centred if even they don't fit. */
function shiftFor(mine: readonly number[], theirs: readonly number[], half: number): number {
  const all = shiftInto([...mine, ...theirs], half);
  if (all !== null) return all;
  const own = shiftInto(mine, half);
  if (own === null) return (Math.min(...mine) + Math.max(...mine)) / 2;
  // Yours in, and as much of the foe as goes with it: the shift nearest the foe's own that keeps you in.
  const foe = shiftInto(theirs, half) ?? (Math.min(...theirs) + Math.max(...theirs)) / 2;
  const lo = Math.max(...mine) - half, hi = Math.min(...mine) + half;
  return clamp(foe, lo, hi);
}

/**
 * The look point from `eye` toward `at`, turned and tilted the least that keeps `mine` (your head and shoulders) on a
 * frame `fovRad` high, and `theirs` (the foe's feet and top) too where they fit. Unchanged with all of them in.
 */
export function keepInFrame(eye: Vec3, at: Vec3, fovRad: number, mine: readonly Vec3[], theirs: readonly Vec3[]): Vec3 {
  const dx = at.x - eye.x, dy = at.y - eye.y, dz = at.z - eye.z, reach = Math.hypot(dx, dy, dz);
  if (reach < 1e-6) return at;
  let yaw = Math.atan2(dx, dz), pitch = Math.atan2(dy, Math.hypot(dx, dz));
  const halfUp = fovRad / 2 - IN_FRAME.marginRad;
  const halfAcross = Math.atan(Math.tan(fovRad / 2) * IN_FRAME.aspect) - IN_FRAME.marginRad;
  let moved = false;
  // A few passes with the foe too, then a few with yours alone: a giant towering over the eye (its top past straight
  // up) can swing those passes about, and yours must be in at the end whatever they did.
  for (let pass = 0; pass < 6; pass++) {
    const own = anglesOf(eye, mine, yaw, pitch), foe = pass < 3 ? anglesOf(eye, theirs, yaw, pitch) : [];
    const turn = shiftFor(own.map((a) => a.across), foe.map((a) => a.across), halfAcross);
    const tilt = shiftFor(own.map((a) => a.tilt), foe.map((a) => a.tilt), halfUp);
    if (Math.abs(turn) < 1e-6 && Math.abs(tilt) < 1e-6) break;
    yaw += turn;
    pitch = clamp(pitch + tilt, -IN_FRAME.mostPitchRad, IN_FRAME.mostPitchRad);
    moved = true;
  }
  if (!moved) return at;
  const c = Math.cos(pitch);
  return { x: eye.x + Math.sin(yaw) * c * reach, y: eye.y + Math.sin(pitch) * reach, z: eye.z + Math.cos(yaw) * c * reach };
}
