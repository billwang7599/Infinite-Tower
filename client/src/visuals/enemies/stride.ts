/**
 * A four-legged beast's legs on the ground: each leg is a thigh and a lower leg, bent at the knee so the foot stays
 * on the ground however the body crouches, leans or rolls; and a walk whose stride matches its speed, so feet don't
 * slide. Angles about a leg's x: positive swings the foot back (−z), as Babylon turns a node.
 */
import { clamp, wrapAngle, type Vec2, type Vec3 } from "@infinite-tower/shared";

/** The walk's phase, in radians per metre walked; a leg swinging ±1/(L × this) then keeps its foot still on the ground. */
export const STRIDE_RAD_PER_M = 2.6;
/** The most a walking body turns from its facing toward its way, and how fast it must go to turn at all (m/s). */
export const MAX_TURN = 1.2;
const TURN_FROM_SPEED = 0.3, TURN_FULL_SPEED = 1.5;
/** Up to this far off its facing, its way counts as forward (it turns into it); further, as backing off. */
const FORWARD_RAD = Math.PI * 0.65;

export interface LegBend { hip: number; knee: number }

const dir = (angle: number) => ({ y: -Math.cos(angle), z: -Math.sin(angle) });

/** The foot's place from the hip (m, in the leg's own plane) for a bend. */
export function footOf(leg: LegBend, a: number, b: number): { y: number; z: number } {
  const thigh = dir(leg.hip), lower = dir(leg.hip + leg.knee);
  return { y: a * thigh.y + b * lower.y, z: a * thigh.z + b * lower.z };
}

/**
 * A leg's bend with its hip `height` (m) over the ground and its foot `theta` along (rad, as the leg's world swing),
 * splayed out `splay`: its foot (radius `foot`) on the ground. `kneeBack`: the knee points back (a foreleg's elbow),
 * else forward (a hind leg's stifle). Out of reach, the leg hangs straight along its swing.
 */
export function plantLeg(height: number, theta: number, splay: number, a: number, b: number, foot: number,
  kneeBack: boolean): LegBend {
  const r = (height - foot) / Math.cos(splay) / Math.cos(theta);
  if (r >= a + b - 1e-9) return { hip: theta, knee: 0 };
  const reach = Math.max(Math.abs(a - b) + 0.02, r);
  const alpha = Math.acos(clamp((a * a + reach * reach - b * b) / (2 * a * reach), -1, 1));
  const beta = Math.acos(clamp((b * b + reach * reach - a * a) / (2 * b * reach), -1, 1));
  return kneeBack ? { hip: theta + alpha, knee: -(alpha + beta) } : { hip: theta - alpha, knee: alpha + beta };
}

/** A hip's height over the ground for a body lowered `y` (m), leaned `lean` (front down) and rolled `roll`. */
export function hipHeight(hip: Vec3, y: number, lean: number, roll: number): number {
  const y1 = hip.x * Math.sin(roll) + hip.y * Math.cos(roll);
  return y + y1 * Math.cos(lean) - hip.z * Math.sin(lean);
}

/** How far (rad) a walking body turns from its facing `yaw` toward its velocity: side-on when it circles. */
export function strideTurn(vel: Vec2 | Vec3, yaw: number, speed: number): number {
  const weight = clamp((speed - TURN_FROM_SPEED) / (TURN_FULL_SPEED - TURN_FROM_SPEED), 0, 1);
  if (weight === 0) return 0;
  let way = wrapAngle(Math.atan2(vel.x, vel.z) - yaw);
  if (Math.abs(way) > FORWARD_RAD) way = wrapAngle(way - Math.PI);
  return clamp(way, -MAX_TURN, MAX_TURN) * weight;
}
