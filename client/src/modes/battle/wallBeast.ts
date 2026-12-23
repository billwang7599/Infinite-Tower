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
 * Where the eye goes: `sideM` out to your right along the wall, `aheadM` toward the beast, `heightM` over the floor.
 * The look goes `lookShare` of the way to the beast, `lookHeightM` over the floor.
 */
export const BESIDE = { sideM: 1.2, aheadM: 0.15, heightM: 1.45, lookShare: 0.6, lookHeightM: 0.65 } as const;

/** The beast's feet as the beside view follows them: eased at `rate` (see dampFactor), at most `mostMPerSec`. */
const FOLLOW_FOE = { rate: 8, mostMPerSec: 4 } as const;

export interface WallBeastState { on: boolean; outTime: number; time: number; foe: Vec3 | null }
export const newWallBeast = (): WallBeastState => ({ on: false, outTime: 0, time: 0, foe: null });

/** The beast's feet as the beside view looks at them, eased so a lunge or a charge doesn't whip the look. */
export function followFoe(s: WallBeastState, foe: Vec3, fresh: boolean, dt: number): Vec3 {
  if (fresh || s.foe === null || s.time === 0) return (s.foe = { ...foe });
  const k = dampFactor(FOLLOW_FOE.rate, dt), dx = (foe.x - s.foe.x) * k, dz = (foe.z - s.foe.z) * k;
  const step = Math.hypot(dx, dz), keep = Math.min(1, (FOLLOW_FOE.mostMPerSec * dt) / Math.max(1e-9, step));
  s.foe.x += dx * keep;
  s.foe.z += dz * keep;
  s.foe.y = foe.y;
  return s.foe;
}

/** This frame's share (0 to 1, smoothstepped) of the beside view, `beast` false when the lock holds a weapon or there's none. */
export function wallBeastShare(s: WallBeastState, beast: boolean, reachM: number | null, liftShare: number, aiming: boolean,
  fresh: boolean, dt: number): number {
  const may = beast && reachM !== null && liftShare > WALL_BEAST.liftFrom && !aiming;
  s.outTime = may && reachM! > WALL_BEAST.outM ? s.outTime + dt : 0;
  if (!may || s.outTime >= WALL_BEAST.outTime) s.on = false;
  else if (reachM! < WALL_BEAST.inM) s.on = true;
  s.time = fresh ? (s.on ? 1 : 0) : clamp(s.time + (s.on ? dt : -dt) / WALL_BEAST.easeTime, 0, 1);
  return smoothstep(0, 1, s.time);
}

/**
 * The beside view's eye and look point: `me` your feet, `foe` the beast's, `yaw` the view's way. The eye stays inside
 * `clearM` of the arena's middle.
 */
export function besideView(me: Vec3, foe: Vec3, yaw: number, floorY: number, clearM: number): { eye: Vec3; at: Vec3 } {
  const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = fz, rz = -fx;
  const eye = {
    x: me.x + rx * BESIDE.sideM + fx * BESIDE.aheadM, y: floorY + BESIDE.heightM, z: me.z + rz * BESIDE.sideM + fz * BESIDE.aheadM,
  };
  const out = Math.hypot(eye.x, eye.z);
  if (out > clearM) Object.assign(eye, { x: (eye.x * clearM) / out, z: (eye.z * clearM) / out });
  const at = {
    x: me.x + (foe.x - me.x) * BESIDE.lookShare, y: floorY + BESIDE.lookHeightM, z: me.z + (foe.z - me.z) * BESIDE.lookShare,
  };
  return { eye, at };
}
