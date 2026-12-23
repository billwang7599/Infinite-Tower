import { clamp, dampFactor, smoothstep, wrapAngle, type Vec3 } from "@infinite-tower/shared";

/**
 * Backed to the arena's edge, the close view has no room behind you: craned up over your head it showed a sword tip and
 * the ground, your fighter under the frame. Instead the eye steps out beside you along the edge, a little over head
 * height, and looks across at you and the locked foe together, whatever it is and however far: you at the frame's left,
 * the foe to the right, seen side-on, so its wind-ups read and it's never behind you.
 *
 * It comes in by how little room the view has behind you (straight back from your shoulder to the wall's margin),
 * from `fromRoomM` (none of it) to `fullRoomM` (all of it), so it has stepped out before the wall has to bring the eye
 * in; never by how far the foe is, so a foe's footwork never bobs it. It eases at most 1/`easeTime` a second,
 * smoothstepped, so backing in at a run it sweeps across rather than snapping.
 */
export const WALL_EDGE = { fromRoomM: 3.6, fullRoomM: 1.6, easeTime: 0.6 } as const;
/**
 * Where the eye goes: `sideM` out to your right along the wall (from `nearSideM` with the foe within `nearM` to
 * `farSideM` from `farM`: the further the foe, the wider apart you and it are seen), `aheadM` toward the foe,
 * `heightM` over the floor. The foe is looked at `lookPastM` past its middle (a beast is long).
 */
export const BESIDE = {
  nearSideM: 1.2, farSideM: 2.4, nearM: 2.4, farM: 10, aheadM: 0.15, heightM: 2.0, lookPastM: 0.6,
} as const;
/**
 * How it frames: your head (`meTopM`) and shoulders (`meLowM`) and the foe from its feet to `foeTopM` (its blade raised
 * overhead, or its own height if more) all fit within the frame less `marginRad` round the edges; the width (vertical,
 * radians) opens up to `mostFovRad` where they wouldn't fit at the view's own. `aspect`: 16:9, the widest a screen sees.
 */
export const EDGE_FRAMING = {
  meTopM: 1.4, meLowM: 0.85, foeTopM: 1.75, marginRad: 7 * (Math.PI / 180), mostFovRad: 88 * (Math.PI / 180), aspect: 16 / 9,
} as const;

/**
 * The beside view follows the foe and its own eye's place eased at `rate` (see dampFactor), at most `mostMPerSec` (the
 * foe) and `eyeMostMPerSec` (the eye), so a lunge, a charge or a knock into the wall never whips it.
 */
const FOLLOW = { rate: 10, mostMPerSec: 12, eyeRate: 12, eyeMostMPerSec: 7 } as const;
/** The beside view's width changes at most this fast (radians a second), so a foe closing in never zooms it. */
const FOV_MOST_RAD_PER_SEC = 0.3;

export interface WallEdgeState { time: number; foe: Vec3 | null; eye: Vec3 | null; fovRad: number | null }
export const newWallEdge = (): WallEdgeState => ({ time: 0, foe: null, eye: null, fovRad: null });

/** `from` eased toward `to` at `rate`, at most `most` m this frame (in place). */
function ease(from: Vec3, to: Vec3, rate: number, most: number, dt: number): Vec3 {
  const k = dampFactor(rate, dt), dx = (to.x - from.x) * k, dy = (to.y - from.y) * k, dz = (to.z - from.z) * k;
  const keep = Math.min(1, most / Math.max(1e-9, Math.hypot(dx, dy, dz)));
  from.x += dx * keep;
  from.y += dy * keep;
  from.z += dz * keep;
  return from;
}

/** The foe's spot as the beside view looks at it. */
export function followFoe(s: WallEdgeState, foe: Vec3, fresh: boolean, dt: number): Vec3 {
  if (fresh || s.foe === null) return (s.foe = { ...foe });
  return ease(s.foe, foe, FOLLOW.rate, FOLLOW.mostMPerSec * dt, dt);
}

/** The beside view's eye, eased toward where it goes; it starts where it goes, as the view only then starts to blend in. */
export function followEye(s: WallEdgeState, goal: Vec3, fresh: boolean, dt: number): Vec3 {
  if (fresh || s.eye === null) return (s.eye = { ...goal });
  return ease(s.eye, goal, FOLLOW.eyeRate, FOLLOW.eyeMostMPerSec * dt, dt);
}

/**
 * This frame's share (0 to 1, smoothstepped) of the beside view: `may` false with no lock, aiming, or a giant (its own
 * framing); `roomM` the room behind you now.
 */
export function wallEdgeShare(s: WallEdgeState, may: boolean, roomM: number, fresh: boolean, dt: number): number {
  const goal = may ? 1 - smoothstep(WALL_EDGE.fullRoomM, WALL_EDGE.fromRoomM, roomM) : 0;
  const most = dt / WALL_EDGE.easeTime;
  s.time = fresh ? goal : s.time + clamp(goal - s.time, -most, most);
  // All the way out, it forgets where its eye and look were: back in, they start from where they go, by you now.
  if (s.time === 0) {
    s.foe = s.eye = null;
    s.fovRad = null;
  }
  return smoothstep(0, 1, s.time);
}

/** The eye's place beside you: `me` your spot, `foe` the foe's, `yaw` the view's way (used only with the two on one spot). */
export function besideEye(me: Vec3, foe: Vec3, yaw: number, floorY: number, clearM: number): Vec3 {
  const tx = foe.x - me.x, tz = foe.z - me.z, tl = Math.hypot(tx, tz);
  const fx = tl > 1e-6 ? tx / tl : Math.sin(yaw), fz = tl > 1e-6 ? tz / tl : Math.cos(yaw), rx = fz, rz = -fx;
  const side = BESIDE.nearSideM + (BESIDE.farSideM - BESIDE.nearSideM) * smoothstep(BESIDE.nearM, BESIDE.farM, tl);
  const eye = { x: me.x + rx * side + fx * BESIDE.aheadM, y: floorY + BESIDE.heightM, z: me.z + rz * side + fz * BESIDE.aheadM };
  const out = Math.hypot(eye.x, eye.z);
  if (out > clearM) Object.assign(eye, { x: (eye.x * clearM) / out, z: (eye.z * clearM) / out });
  return eye;
}

/** The beside view's width, eased toward `goal` at a capped pace; it starts where it goes. */
export function followFov(s: WallEdgeState, goal: number, fresh: boolean, dt: number): number {
  if (fresh || s.fovRad === null) return (s.fovRad = goal);
  const most = FOV_MOST_RAD_PER_SEC * dt;
  return (s.fovRad += clamp(goal - s.fovRad, -most, most));
}

/**
 * From `eye`, the look point and width that frame you (`me` your spot, `floorY` the floor under you) and the foe (`foe`
 * its spot, `foeFloorY` under it, `foeHeightM` tall): tilted halfway between the
 * highest and lowest of your head, your shoulders, its feet and its top; wide enough for both, at least `fovRad`; turned
 * from the foe toward you only as far as it must.
 */
export function besideLook(eye: Vec3, me: Vec3, floorY: number, foe: Vec3, foeFloorY: number, foeHeightM: number,
  fovRad: number): { at: Vec3; fovRad: number } {
  const f = EDGE_FRAMING, tx = foe.x - me.x, tz = foe.z - me.z, tl = Math.max(1e-6, Math.hypot(tx, tz));
  const past = { x: foe.x + (tx / tl) * BESIDE.lookPastM, z: foe.z + (tz / tl) * BESIDE.lookPastM };
  const yawTo = (p: { x: number; z: number }) => Math.atan2(p.x - eye.x, p.z - eye.z);
  const meYaw = yawTo(me), foeYaw = yawTo(past), midYaw = yawTo(foe);
  const apart = Math.max(Math.abs(wrapAngle(foeYaw - meYaw)), Math.abs(wrapAngle(midYaw - meYaw)));
  const flatTo = (p: { x: number; z: number }) => Math.max(0.3, Math.hypot(p.x - eye.x, p.z - eye.z));
  const pitchTo = (p: { x: number; z: number }, y: number) => Math.atan2(y - eye.y, flatTo(p));
  const pitches = [
    pitchTo(me, floorY + f.meTopM), pitchTo(me, floorY + f.meLowM),
    pitchTo(foe, foeFloorY), pitchTo(foe, foeFloorY + Math.max(f.foeTopM, foeHeightM)),
  ];
  const high = Math.max(...pitches), low = Math.min(...pitches), pitch = (high + low) / 2;
  // Wide enough up and down for the span, and across for how far apart you and the foe stand (at 16:9).
  const tallFov = high - low + 2 * f.marginRad;
  const acrossHalf = apart / 2 + f.marginRad + (Math.atan(0.35 / Math.max(0.5, flatTo(me))) + Math.atan(0.5 / flatTo(foe))) / 2;
  const wideFov = 2 * Math.atan(Math.tan(Math.min(acrossHalf, 1.5)) / f.aspect);
  const fov = clamp(Math.max(tallFov, wideFov), fovRad, Math.max(fovRad, f.mostFovRad));
  // It looks at the foe, as near the way you walk and swing as it can, and turns toward you only as far as it must
  // to bring you in from the frame's edge.
  const meHalf = Math.atan(0.35 / Math.max(0.5, flatTo(me)));
  const meMost = Math.max(0, Math.atan(Math.tan(fov / 2) * f.aspect) - f.marginRad - meHalf);
  const fromMe = wrapAngle(foeYaw - meYaw), meWay = meYaw + Math.sign(fromMe) * Math.min(Math.abs(fromMe), meMost);
  // And never so far toward you that the foe's middle and sides leave the other edge.
  const foeMost = Math.max(0, Math.atan(Math.tan(fov / 2) * f.aspect) - f.marginRad - Math.atan(0.5 / flatTo(foe)));
  const yaw = midYaw + clamp(wrapAngle(meWay - midYaw), -foeMost, foeMost);
  const reach = flatTo(past), c = Math.cos(pitch);
  const at = {
    x: eye.x + Math.sin(yaw) * c * reach, y: eye.y + Math.sin(pitch) * reach, z: eye.z + Math.cos(yaw) * c * reach,
  };
  return { at, fovRad: fov };
}
