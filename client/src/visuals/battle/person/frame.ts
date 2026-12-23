import type { Look, Vec3 } from "@infinite-tower/shared";
import { BATTLE_BUILDS } from "../../../gfx/look/body.js";
import { M_PER_PX, restAt } from "./skeleton.js";
import { STRIDE, type Stride } from "./motion.js";
import { JOINT_LIMITS } from "../armBend.js";

/**
 * The swing frame: the body every hand target is placed from (sprite pixels), the toy-like one the fights were made
 * on. Every guard, swing, block and bow pose puts the hands from this shoulder at this arm's reach, and the legs here
 * set how low the body sits as the knees bend, so a build of other proportions (skeleton.ts) holds every blade,
 * shield and bow exactly where the fight has it: its arms reach for the same places.
 */
export const SWING_FRAME = { shoulderOutPx: 7, shoulderPx: 28.4, reachPx: 13.2, hipsPx: 16, thighPx: 7, shinPx: 6.5 } as const;

const F = SWING_FRAME;
const THIGH_M = F.thighPx * M_PER_PX, SHIN_M = F.shinPx * M_PER_PX, HIP_M = F.hipsPx * M_PER_PX;
const BODY_THIGH_M = -restAt("shin.R", "medium").y, BODY_SHIN_M = -restAt("foot.R", "medium").y;
const BODY_HIP_M = restAt("hips", "medium").y;

/** The frame's sword shoulder out from the middle, its height and its reach (m), for a body type. */
export function swingFrame(body: Look["body"]): { shoulderM: number; shoulderY: number; reachM: number } {
  const wide = BATTLE_BUILDS[body].shoulder / BATTLE_BUILDS.medium.shoulder;
  return { shoulderM: F.shoulderOutPx * wide * M_PER_PX, shoulderY: F.shoulderPx * M_PER_PX, reachM: F.reachPx * M_PER_PX };
}

/** How far (m) a leg's foot rises toward its hip from hanging straight, for legs this long. */
export function legDropOf(thigh: Vec3, shin: Vec3, thighM: number, shinM: number): number {
  return thighM + shinM - Math.cos(thigh.z) * (thighM * Math.cos(thigh.x) + shinM * Math.cos(thigh.x + shin.x));
}

const standingM = (s: Stride, legM: number) =>
  Math.sqrt((((STRIDE.reachShare + (STRIDE.run.reachShare - STRIDE.reachShare) * s.run) * legM) ** 2) - s.halfM ** 2);

/**
 * How much higher (m) the body's root sits than the frame's would in the same pose: standing or crouched (the legs'
 * angles), or walking (`walk`: its stride, its lean and the landing's dip as a share of the legs' length).
 */
export function rootRise(
  legs: { thighR: Vec3; shinR: Vec3; thighL: Vec3; shinL: Vec3 }, walk: { s: Stride; lean: number; dip: number } | null,
): number {
  if (walk) {
    const { s, lean, dip } = walk, cl = Math.cos(lean), body = BODY_THIGH_M + BODY_SHIN_M, frame = THIGH_M + SHIN_M;
    return (standingM(s, body) - standingM(s, frame)) - dip * (body - frame) - (BODY_HIP_M - HIP_M) * cl;
  }
  const drop = (t: number, k: number) => Math.min(
    legDropOf(legs.thighR, legs.shinR, t, k), legDropOf(legs.thighL, legs.shinL, t, k));
  return drop(THIGH_M, SHIN_M) - drop(BODY_THIGH_M, BODY_SHIN_M);
}

/**
 * `at` (in the root's frame) moved so that, with the root `rise` m higher and turned `turn` (Babylon's Euler), it is
 * where it was in the world.
 */
export function keptInWorld(at: Vec3, rise: number, turn: Vec3): Vec3 {
  if (!rise) return at;
  // The world's (0, −rise, 0) in the root's frame: undo its turn, y then x then z (Babylon's order is y, x, z).
  let x = 0, y = -rise, z = 0;
  const cy = Math.cos(turn.y), sy = Math.sin(turn.y);
  [x, z] = [x * cy - z * sy, x * sy + z * cy];
  const cx = Math.cos(turn.x), sx = Math.sin(turn.x);
  [y, z] = [y * cx + z * sx, -y * sx + z * cx];
  const cz = Math.cos(turn.z), sz = Math.sin(turn.z);
  [x, y] = [x * cz + y * sz, -x * sz + y * cz];
  return { x: at.x + x, y: at.y + y, z: at.z + z };
}

/** `v` turned by Babylon's Euler `r` (z, then x, then y). */
function turned(v: Vec3, r: Vec3): Vec3 {
  let { x, y, z } = v;
  const cz = Math.cos(r.z), sz = Math.sin(r.z);
  [x, y] = [x * cz - y * sz, x * sz + y * cz];
  const cx = Math.cos(r.x), sx = Math.sin(r.x);
  [y, z] = [y * cx - z * sx, y * sx + z * cx];
  const cy = Math.cos(r.y), sy = Math.sin(r.y);
  [x, z] = [x * cy + z * sy, -x * sy + z * cy];
  return { x, y, z };
}

const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const px = (y: number): Vec3 => ({ x: 0, y: y * M_PER_PX, z: 0 });
const ARM_M = F.reachPx * M_PER_PX / 2;
const NEAREST_M = Math.sqrt(2 * ARM_M * ARM_M * (1 + Math.cos(JOINT_LIMITS.elbowFoldRad)));

/** The frame body's shoulder (`side` 1 the right) in the root's frame, its hips, spine and chest turned as `turns`. */
export function frameShoulder(turns: Record<"hips" | "spine" | "chest", Vec3>, side: 1 | -1, body: Look["body"]): Vec3 {
  const { shoulderM } = swingFrame(body), shoulder = { x: side * shoulderM, y: F.shoulderPx * M_PER_PX - 26 * M_PER_PX, z: 0 };
  // Hips at 16, the spine 5 above, the chest 5 above that (the frame body's), the shoulder off the chest.
  const chest = add(px(5), turned(shoulder, turns.chest));
  return add(px(F.hipsPx), turned(add(px(5), turned(chest, turns.spine)), turns.hips));
}

/** Where the frame body's arm, from `shoulder`, would put a hand reaching for `target` (both in the root's frame). */
export function frameReach(shoulder: Vec3, target: Vec3): Vec3 {
  const d = { x: target.x - shoulder.x, y: target.y - shoulder.y, z: target.z - shoulder.z };
  const l = Math.hypot(d.x, d.y, d.z);
  if (l < 1e-9) return target;
  const k = Math.min(2 * ARM_M, Math.max(NEAREST_M, l)) / l;
  return k === 1 ? target : { x: shoulder.x + d.x * k, y: shoulder.y + d.y * k, z: shoulder.z + d.z * k };
}
