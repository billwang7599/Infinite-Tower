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
export interface WallEdgeState { time: number; /** How far it has risen over you (m). */ rise: number; foe: Vec3 | null; /** The eye's offset from you. */ eye: Vec3 | null; fovRad: number | null; side: 1 | -1; look: Vec3 | null }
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
    const squeeze = Math.max(1 - smoothstep(OVER.fromShare, 1, flat / goalFlat), smoothstep(OVER.leftFrom, OVER.leftFull, left));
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
  // One right on you (the eye behind you squeezed into your head by the wall) has no way round you of its own worth
  // going by: the way is the other's, as much as it's in by you (both in by you, a's).
  const aOwn = smoothstep(0.05, 0.4, aFlat), bOwn = smoothstep(0.05, 0.4, bFlat);
  const way = from + turn * (1 - (1 - share) * aOwn) * bOwn;
  const flat = aFlat + (bFlat - aFlat) * share;
  const eye = { x: me.x + Math.sin(way) * flat, y: a.y + (b.y - a.y) * share, z: me.z + Math.cos(way) * flat };
  const out = Math.hypot(eye.x, eye.z);
  if (out > clearM) Object.assign(eye, { x: (eye.x * clearM) / out, z: (eye.z * clearM) / out });
  return eye;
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
    s.rise = 0;
    s.fovRad = null;
    s.look = null;
    s.side = 1;
  }
  return smoothstep(0, 1, s.time);
}

/**
 * The eye's place beside you: `me` your spot, `foe` the foe's, `yaw` the view's way (used only with the two on one spot).
 * `foeNow`: where the foe stands now. It goes out to the lock's right, along the wall; with the foe off along the wall
 * that way, the right runs into the wall, so past `SWAP_RAD` the eye takes the lock's left instead (which faces into the arena), and back only past as
 * far the other way: no flip-flop about straight in.
 */
export function besideEye(s: WallEdgeState, me: Vec3, foe: Vec3, foeNow: Vec3, yaw: number, floorY: number,
  clearM: number): Vec3 {
  const tx = foe.x - me.x, tz = foe.z - me.z, tl = Math.hypot(tx, tz);
  const fx = tl > 1e-6 ? tx / tl : Math.sin(yaw), fz = tl > 1e-6 ? tz / tl : Math.cos(yaw);
  // The side goes by where the foe stands now (`foeNow`), not the eased spot the view follows, which lags behind it.
  const nx = foeNow.x - me.x, nz = foeNow.z - me.z, nl = Math.max(1e-6, Math.hypot(nx, nz)), ml = Math.hypot(me.x, me.z);
  const inward = ml > 1e-6 ? (s.side * (-(nz / nl) * me.x + (nx / nl) * me.z)) / ml : 0;
  if (inward < -Math.sin(SWAP_RAD)) s.side = s.side === 1 ? -1 : 1;
  const rx = fz * s.side, rz = -fx * s.side;
  const side = BESIDE.nearSideM + (BESIDE.farSideM - BESIDE.nearSideM) * smoothstep(BESIDE.nearM, BESIDE.farM, tl);
  const eye = { x: me.x + rx * side + fx * BESIDE.aheadM, y: floorY + BESIDE.heightM, z: me.z + rz * side + fz * BESIDE.aheadM };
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
  // Right over you (crossing to your other side) the way to you swings round and these angles mean nothing: there it
  // looks down between your head and shoulders and the foe instead, so neither leaves the frame.
  const meShare = smoothstep(0.35, 0.9, Math.hypot(me.x - eye.x, me.z - eye.z));
  const yaw = midYaw + clamp(wrapAngle(meWay - midYaw), -foeMost, foeMost);
  const reach = flatTo(past), c = Math.cos(pitch);
  const at = {
    x: eye.x + Math.sin(yaw) * c * reach, y: eye.y + Math.sin(pitch) * reach, z: eye.z + Math.cos(yaw) * c * reach,
  };
  const points = framed(me, floorY, foe, foeFloorY, Math.max(f.foeTopM, foeHeightM));
  // Its tilt then puts the four as far from the top as from the bottom, as the frame shows them, not as angles alone.
  const level = centred(eye, points, yaw, pitch, false);
  const levelAt = { x: eye.x + level.x * reach, y: eye.y + level.y * reach, z: eye.z + level.z * reach };
  if (meShare >= 1) return { at: levelAt, fovRad: fov };
  const over = overLook(eye, points);
  const way = blendWay(over, level, meShare);
  return { at: { x: eye.x + way.x * reach, y: eye.y + way.y * reach, z: eye.z + way.z * reach }, fovRad: fov };
}

const unit = (p: Vec3, from: Vec3): Vec3 => {
  const x = p.x - from.x, y = p.y - from.y, z = p.z - from.z, n = Math.max(1e-9, Math.hypot(x, y, z));
  return { x: x / n, y: y / n, z: z / n };
};

/** `a` turned toward `b` by `share` (unit; a and b never opposite here). */
function blendWay(a: Vec3, b: Vec3, share: number): Vec3 {
  const x = a.x + (b.x - a.x) * share, y = a.y + (b.y - a.y) * share, z = a.z + (b.z - a.z) * share;
  const n = Math.max(1e-9, Math.hypot(x, y, z));
  return { x: x / n, y: y / n, z: z / n };
}

/** Your head and shoulders, the foe's feet and its top (`foeTopM` over its floor). */
const framed = (me: Vec3, floorY: number, foe: Vec3, foeFloorY: number, foeTopM: number): Vec3[] => [
  { x: me.x, y: floorY + EDGE_FRAMING.meTopM, z: me.z }, { x: me.x, y: floorY + EDGE_FRAMING.meLowM, z: me.z },
  { x: foe.x, y: foeFloorY, z: foe.z }, { x: foe.x, y: foeFloorY + foeTopM, z: foe.z },
];

/** From an eye over you: the way that puts all of `points` in the middle of the frame, across and up and down alike. */
function overLook(eye: Vec3, points: readonly Vec3[]): Vec3 {
  const sum = points.map((p) => unit(p, eye)).reduce((s, w) => ({ x: s.x + w.x, y: s.y + w.y, z: s.z + w.z }));
  return centred(eye, points, Math.atan2(sum.x, sum.z), Math.atan2(sum.y, Math.hypot(sum.x, sum.z)), true);
}

/**
 * The look from `yaw` and `pitch` turned so `points` spread as far each way from the frame's middle as they're seen
 * (their angles off the look, from a few passes): up and down, and also across with `across`.
 */
function centred(eye: Vec3, points: readonly Vec3[], yaw: number, pitch: number, across: boolean): Vec3 {
  const ways = points.map((p) => unit(p, eye));
  for (let pass = 0; pass < 4; pass++) {
    // Each point in the look's own frame: right, up, ahead.
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    let lo = Infinity, hi = -Infinity, left = Infinity, right = -Infinity;
    for (const w of ways) {
      const r = w.x * cy - w.z * sy, flatAhead = w.x * sy + w.z * cy;
      const ahead = Math.max(1e-3, flatAhead * cp + w.y * sp), up = w.y * cp - flatAhead * sp;
      lo = Math.min(lo, Math.atan2(up, ahead));
      hi = Math.max(hi, Math.atan2(up, ahead));
      left = Math.min(left, Math.atan2(r, ahead));
      right = Math.max(right, Math.atan2(r, ahead));
    }
    if (across) yaw += (left + right) / 2;
    pitch = clamp(pitch + (lo + hi) / 2, -1.45, 1.45);
  }
  return { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) };
}
