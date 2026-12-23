import { clamp, dampFactor, smoothstep, type Vec3 } from "@infinite-tower/shared";

/**
 * Backed to the arena's wall with a beast (a boar, a wolf: no weapon) close in front, the view lifted over your head
 * looks straight down on its back, its head and wind-up under you. Instead the eye steps out beside you along the
 * wall, at shoulder height, and looks across at the beast, seen three-quarter on, its head and the ground in front of
 * it clear of your body; you stand at the frame's left. A weapon-holder at the wall keeps its own rule (first person).
 *
 * `inM`/`outM`: the beast comes this near to bring the view in, and must stand past `outM` for `outTime` to let it go,
 * so a lunge in and out never bobs it. `easeTime`: in and out, smoothstepped. `liftFrom`: only once the wall has lifted
 * the view this far (0 to 1).
 */
export const WALL_BEAST = { inM: 2.4, outM: 3.2, outTime: 0.75, easeTime: 0.4, liftFrom: 0.5 } as const;
/**
 * Where the eye goes: `sideM` out to your right along the wall, `aheadM` toward the beast (less than 0: back), `heightM`
 * over the floor. It looks at a point `lookPastM` past the beast, `lookHeightM` over the floor: walking and swings go
 * the lock's way, so the look stays within about 45° of it and W still reads as "into the frame".
 */
export const BESIDE = { sideM: 1.2, aheadM: 0.15, heightM: 2.0, lookPastM: 0.6, lookHeightM: 0.5 } as const;

/**
 * The beside view follows the beast's feet and its own eye's place eased at `rate` (see dampFactor), at most
 * `mostMPerSec` (the look) and `eyeMostMPerSec` (the eye), so a lunge, a charge or a knock into the wall never whips it.
 */
const FOLLOW = { rate: 8, mostMPerSec: 4, eyeRate: 12, eyeMostMPerSec: 7 } as const;

export interface WallBeastState { on: boolean; outTime: number; time: number; foe: Vec3 | null; eye: Vec3 | null }
export const newWallBeast = (): WallBeastState => ({ on: false, outTime: 0, time: 0, foe: null, eye: null });

/** `from` eased toward `to` at `rate`, at most `most` m this frame (in place). */
function ease(from: Vec3, to: Vec3, rate: number, most: number, dt: number): Vec3 {
  const k = dampFactor(rate, dt), dx = (to.x - from.x) * k, dy = (to.y - from.y) * k, dz = (to.z - from.z) * k;
  const keep = Math.min(1, most / Math.max(1e-9, Math.hypot(dx, dy, dz)));
  from.x += dx * keep;
  from.y += dy * keep;
  from.z += dz * keep;
  return from;
}

/** The beast's feet as the beside view looks at them. */
export function followFoe(s: WallBeastState, foe: Vec3, fresh: boolean, dt: number): Vec3 {
  if (fresh || s.foe === null) return (s.foe = { ...foe });
  return ease(s.foe, foe, FOLLOW.rate, FOLLOW.mostMPerSec * dt, dt);
}

/** The beside view's eye, eased toward where it goes; it starts where it goes, as the view only then starts to blend in. */
export function followEye(s: WallBeastState, goal: Vec3, fresh: boolean, dt: number): Vec3 {
  if (fresh || s.eye === null) return (s.eye = { ...goal });
  return ease(s.eye, goal, FOLLOW.eyeRate, FOLLOW.eyeMostMPerSec * dt, dt);
}

/** This frame's share (0 to 1, smoothstepped) of the beside view, `beast` false when the lock holds a weapon or there's none. */
export function wallBeastShare(s: WallBeastState, beast: boolean, reachM: number | null, liftShare: number, aiming: boolean,
  fresh: boolean, dt: number): number {
  const may = beast && reachM !== null && liftShare > WALL_BEAST.liftFrom && !aiming;
  s.outTime = may && reachM! > WALL_BEAST.outM ? s.outTime + dt : 0;
  if (!may || s.outTime >= WALL_BEAST.outTime) s.on = false;
  else if (reachM! < WALL_BEAST.inM) s.on = true;
  s.time = fresh ? (s.on ? 1 : 0) : clamp(s.time + (s.on ? dt : -dt) / WALL_BEAST.easeTime, 0, 1);
  // All the way out, it forgets where its eye and look were: back in, they start from where they go, by you now.
  if (s.time === 0) s.foe = s.eye = null;
  return smoothstep(0, 1, s.time);
}

/**
 * The beside view's eye and look point: `me` your feet, `foe` the beast's, `yaw` the view's way (used only with the two on one spot). The eye stays inside
 * `clearM` of the arena's middle.
 */
export function besideView(me: Vec3, foe: Vec3, yaw: number, floorY: number, clearM: number): { eye: Vec3; at: Vec3 } {
  // The lock's way (the way you walk and swing), not the view's: the framing turns the view off it to set you aside.
  const tx = foe.x - me.x, tz = foe.z - me.z, tl = Math.hypot(tx, tz);
  const fx = tl > 1e-6 ? tx / tl : Math.sin(yaw), fz = tl > 1e-6 ? tz / tl : Math.cos(yaw), rx = fz, rz = -fx;
  const eye = {
    x: me.x + rx * BESIDE.sideM + fx * BESIDE.aheadM, y: floorY + BESIDE.heightM, z: me.z + rz * BESIDE.sideM + fz * BESIDE.aheadM,
  };
  const out = Math.hypot(eye.x, eye.z);
  if (out > clearM) Object.assign(eye, { x: (eye.x * clearM) / out, z: (eye.z * clearM) / out });
  const at = { x: foe.x + fx * BESIDE.lookPastM, y: floorY + BESIDE.lookHeightM, z: foe.z + fz * BESIDE.lookPastM };
  return { eye, at };
}
