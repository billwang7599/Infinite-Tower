import { clamp, dampFactor, smoothstep, wrapAngle, type Vec3 } from "@infinite-tower/shared";
import { WALL_AIM, wallAimSide } from "./wallAim.js";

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
 * `heightM` over the floor. The foe is looked at `lookPastM` past its middle (a beast is long). A giant's whole body,
 * arms out either side and towering over you, fits beside you only from further out: at least `giantSideM`.
 */
export const BESIDE = {
  nearSideM: 1.2, farSideM: 2.4, nearM: 2.4, farM: 10, aheadM: 0.15, heightM: 2.0, lookPastM: 0.6, giantSideM: 4,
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
 * foe) and `eyeMostMPerSec` (the eye's place round you, swinging round you at most `eyeSwingMostRadPerSec`), its look
 * turning at most `lookMostRadPerSec`, so a lunge, a charge or a knock into the wall never whips it.
 */
const FOLLOW = {
  rate: 10, mostMPerSec: 12, eyeRate: 12, eyeMostMPerSec: 5, eyeSwingMostRadPerSec: 200 * (Math.PI / 180),
  lookMostRadPerSec: 300 * (Math.PI / 180),
} as const;
/** The beside view's width changes at most this fast (radians a second), so a foe closing in never zooms it. */
const FOV_MOST_RAD_PER_SEC = 0.3;

/** `side`: the eye out to the lock's right (1) or left (-1). */
export interface WallEdgeState {
  time: number;
  /** How far it has risen over you (m). */
  rise: number;
  foe: Vec3 | null;
  /** The eye's offset from you. */
  eye: Vec3 | null;
  fovRad: number | null;
  side: 1 | -1;
  look: Vec3 | null;
}
export const newWallEdge = (): WallEdgeState => ({ time: 0, rise: 0, foe: null, eye: null, fovRad: null, side: 1, look: null });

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

/**
 * The beside view's eye, eased toward `goal` as an offset from `me` (your spot), so your own steps carry it at once
 * and only its swing round you eases: strafing round a close foe, you never walk out past it. It stays inside
 * `clearM` of the arena's middle, and starts where it goes, as the view only then starts to blend in.
 */
export function followEye(
  s: WallEdgeState, me: Vec3, foe: Vec3, goal: Vec3, clearM: number, fresh: boolean, dt: number,
  rise: { floorY: number; foeTopY: number } | null = null,
): Vec3 {
  const off = { x: goal.x - me.x, y: goal.y - me.y, z: goal.z - me.z };
  if (fresh || s.eye === null) s.eye = off;
  else {
    // Round you, never across you: its way round you and its distance ease apart, so swapping to your other side it
    // swings round behind you (away from the foe), where the wall squeezes it in over you, instead of cutting across
    // in front, on the line to the foe, where it could frame neither you nor it.
    const was = s.eye, wasFlat = Math.hypot(was.x, was.z), goalFlat = Math.hypot(off.x, off.z);
    const from = Math.atan2(was.x, was.z), to = Math.atan2(off.x, off.z);
    const turn = roundTurn(from, to, Math.atan2(foe.x - me.x, foe.z - me.z));
    const k = dampFactor(FOLLOW.eyeRate, dt), mostM = FOLLOW.eyeMostMPerSec * dt;
    const mostRad = Math.min(mostM / Math.max(0.5, wasFlat, goalFlat), FOLLOW.eyeSwingMostRadPerSec * dt);
    const way = from + clamp(turn * k, -mostRad, mostRad);
    const flat = wasFlat + clamp((goalFlat - wasFlat) * k, -mostM, mostM);
    const y = was.y + clamp((off.y - was.y) * k, -mostM, mostM);
    s.eye = { x: Math.sin(way) * flat, y, z: Math.cos(way) * flat };
  }
  const eye = { x: me.x + s.eye.x, y: me.y + s.eye.y, z: me.z + s.eye.z }, out = Math.hypot(eye.x, eye.z);
  if (out > clearM) Object.assign(eye, { x: (eye.x * clearM) / out, z: (eye.z * clearM) / out });
  // Squeezed in by the wall behind you, it's over you: it rises (smoothly, by how squeezed) high enough to look down
  // at your head and shoulders and the foe's top together (besideLook's overLook).
  if (rise) {
    const goalFlat = Math.max(1e-6, Math.hypot(off.x, off.z)), flat = Math.hypot(eye.x - me.x, eye.z - me.z);
    const left = Math.hypot(off.x - s.eye.x, off.z - s.eye.z) / goalFlat;
    const squeeze = Math.max(1 - smoothstep(OVER.fromShare, 1, flat / goalFlat),
      smoothstep(OVER.leftFrom, OVER.leftFull, left));
    const foeM = Math.hypot(foe.x - me.x, foe.z - me.z);
    const high = Math.max(rise.floorY + EDGE_FRAMING.meTopM, rise.foeTopY) + OVER.heightPerFoeM * foeM;
    const goalRise = Math.max(0, (high - eye.y) * squeeze), most = OVER.riseMPerSec * dt;
    s.rise = fresh ? goalRise : s.rise + clamp(goalRise - s.rise, -most, most);
    eye.y += s.rise;
  }
  return eye;
}

/**
 * Over you (swapping to your other side, behind you with no room) it rises to `heightPerFoeM` over the higher of your
 * head and the foe's top per metre the foe is off: all of it squeezed in to nothing, none from `fromShare` of its
 * distance out; and as soon as a swap starts, by how far it has left to go round (none under `leftFrom` of its distance
 * out, all from `leftFull`), so it's up before it's over you. It rises and comes down at most `riseMPerSec`.
 */
const OVER = { leftFrom: 0.3, leftFull: 1, fromShare: 0.75, heightPerFoeM: 0.5, riseMPerSec: 4 } as const;

/** The turn (radians) from way `from` to way `to` round you: the short way, unless the way to the foe lies on it. */
function roundTurn(from: number, to: number, foeWay: number): number {
  const short = wrapAngle(to - from), toFoe = wrapAngle(foeWay - from);
  const across = Math.sign(toFoe) === Math.sign(short) && Math.abs(toFoe) < Math.abs(short);
  return across ? short - Math.sign(short) * 2 * Math.PI : short;
}

/**
 * `share` of the way from the eye `a` to the eye `b` round `me`, by way round you (never through the foe's side) and
 * distance from you, so two on either side of you never blend through your head; inside `clearM` of the middle.
 */
export function blendRound(me: Vec3, a: Vec3, b: Vec3, foe: Vec3, share: number, clearM: number): Vec3 {
  const ax = a.x - me.x, az = a.z - me.z, bx = b.x - me.x, bz = b.z - me.z;
  const aFlat = Math.hypot(ax, az), bFlat = Math.hypot(bx, bz);
  const from = Math.atan2(ax, az), turn = roundTurn(from, Math.atan2(bx, bz), Math.atan2(foe.x - me.x, foe.z - me.z));
  // One right on you (the eye behind you squeezed in over you by the wall) has no way round you of its own worth
  // going by: the way is the other's, as much as it's in by you.
  const aOwn = smoothstep(0.05, 0.4, aFlat);
  const way = from + turn * (1 - (1 - share) * aOwn);
  const flat = aFlat + (bFlat - aFlat) * share;
  const eye = { x: me.x + Math.sin(way) * flat, y: a.y + (b.y - a.y) * share, z: me.z + Math.cos(way) * flat };
  const out = Math.hypot(eye.x, eye.z);
  if (out > clearM) Object.assign(eye, { x: (eye.x * clearM) / out, z: (eye.z * clearM) / out });
  return eye;
}

/**
 * This frame's share (0 to 1, smoothstepped) of the beside view: `may` false with no lock or aiming (a giant too: craned
 * over your head at the wall its view looked down at you, not at it); `roomM` the room behind you now.
 */
export function wallEdgeShare(s: WallEdgeState, may: boolean, roomM: number, fresh: boolean, dt: number): number {
  const goal = may ? 1 - smoothstep(WALL_EDGE.fullRoomM, WALL_EDGE.fromRoomM, roomM) : 0;
  const most = dt / WALL_EDGE.easeTime;
  s.time = fresh ? goal : s.time + clamp(goal - s.time, -most, most);
  // All the way out, it forgets where its eye and look were: back in, they start from where they go, by you now.
  if (s.time === 0) {
    s.foe = s.eye = null;
    s.rise = 0;
    s.fovRad = null;
    s.look = null;
    s.side = 1;
  }
  return smoothstep(0, 1, s.time);
}

/**
 * The eye's place beside you: `me` your spot, `foe` the foe's, `yaw` the view's way (used only with the two on one spot).
 * `foeNow`: where the foe stands now; `giant`: the foe is a giant. It goes out to the lock's right, along the wall; with the foe off along the wall
 * that way, the right runs into the wall, so past `SWAP_RAD` the eye takes the lock's left instead (which faces into the arena), and back only past as
 * far the other way: no flip-flop about straight in.
 */
export function besideEye(s: WallEdgeState, me: Vec3, foe: Vec3, foeNow: Vec3, yaw: number, floorY: number,
  clearM: number, giant = false, aim: { share: number; reachM: number } | null = null): Vec3 {
  const tx = foe.x - me.x, tz = foe.z - me.z, tl = Math.hypot(tx, tz);
  const fx = tl > 1e-6 ? tx / tl : Math.sin(yaw), fz = tl > 1e-6 ? tz / tl : Math.cos(yaw);
  // The side goes by where the foe stands now (`foeNow`), not the eased spot the view follows, which lags behind it.
  const nx = foeNow.x - me.x, nz = foeNow.z - me.z, nl = Math.max(1e-6, Math.hypot(nx, nz)), ml = Math.hypot(me.x, me.z);
  const inward = ml > 1e-6 ? (s.side * (-(nz / nl) * me.x + (nx / nl) * me.z)) / ml : 0;
  if (inward < -Math.sin(SWAP_RAD)) s.side = s.side === 1 ? -1 : 1;
  const rx = fz * s.side, rz = -fx * s.side;
  const near = BESIDE.nearSideM + (BESIDE.farSideM - BESIDE.nearSideM) * smoothstep(BESIDE.nearM, BESIDE.farM, tl);
  const own = giant ? Math.max(near, BESIDE.giantSideM) : near;
  // Aiming, it stands further out along the wall and a little lower (wallAim.ts), `aim.share` of the way.
  const t = aim?.share ?? 0, side = t > 0 ? own + (wallAimSide(own, aim!.reachM, giant) - own) * t : own;
  const heightM = BESIDE.heightM + (WALL_AIM.heightM - BESIDE.heightM) * t;
  const eye = { x: me.x + rx * side + fx * BESIDE.aheadM, y: floorY + heightM, z: me.z + rz * side + fz * BESIDE.aheadM };
  const out = Math.hypot(eye.x, eye.z);
  if (out > clearM) Object.assign(eye, { x: (eye.x * clearM) / out, z: (eye.z * clearM) / out });
  return eye;
}
/** How far (radians) the foe stands off straight in, toward the eye's side along the wall, before the eye swaps sides. */
const SWAP_RAD = 25 * (Math.PI / 180);

/** The beside view's width, eased toward `goal` at a capped pace; it starts where it goes. */
export function followFov(s: WallEdgeState, goal: number, fresh: boolean, dt: number): number {
  if (fresh || s.fovRad === null) return (s.fovRad = goal);
  const most = FOV_MOST_RAD_PER_SEC * dt;
  return (s.fovRad += clamp(goal - s.fovRad, -most, most));
}

/** The beside view's look point from `eye`, its way turned toward `goal`'s at a capped pace; it starts where it goes. */
export function followLook(s: WallEdgeState, eye: Vec3, goal: Vec3, fresh: boolean, dt: number): Vec3 {
  const gx = goal.x - eye.x, gy = goal.y - eye.y, gz = goal.z - eye.z, reach = Math.max(1e-6, Math.hypot(gx, gy, gz));
  const want = { x: gx / reach, y: gy / reach, z: gz / reach };
  if (fresh || s.look === null) s.look = want;
  else {
    const was = s.look, angle = Math.acos(clamp(was.x * want.x + was.y * want.y + was.z * want.z, -1, 1));
    const k = angle > 1e-6 ? Math.min(1, (FOLLOW.lookMostRadPerSec * dt) / angle) : 1;
    // Turned k of the way along the arc (slerp).
    const sa = Math.sin(angle), a = angle > 1e-6 ? Math.sin((1 - k) * angle) / sa : 1 - k, b = angle > 1e-6 ? Math.sin(k * angle) / sa : k;
    const n = { x: was.x * a + want.x * b, y: was.y * a + want.y * b, z: was.z * a + want.z * b }, nl = Math.hypot(n.x, n.y, n.z);
    s.look = { x: n.x / nl, y: n.y / nl, z: n.z / nl };
  }
  return { x: eye.x + s.look.x * reach, y: eye.y + s.look.y * reach, z: eye.z + s.look.z * reach };
}

