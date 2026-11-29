import { clamp, type Vec2, type Vec3 } from "@infinite-tower/shared";
import type { PosedJoint } from "../person/pose.js";
import { motionClips } from "./clip.js";
import { HELD_CLIPS } from "./held.js";

/**
 * A held or interrupted motion made in Blender (art-lab/blender/held_clips.py), sampled `fps` times a second of its
 * own reference seconds. A "hold" (`phases` its start, where it has settled, the end of its loop) is held for as long
 * as it lasts: its way in is stretched to the time it's given, then it loops from settled to the end. A "span"
 * (`phases` its start and end) is played over the duration of what it shows. Written for the right hand, in the
 * root's frame: `joints` Babylon Euler radians, added to the body's pose; `carry` how everything held is moved as one
 * (`at` m, `turn` Euler radians about the sword hand). Each is x, y, z per sample, flat.
 */
export interface HeldClip {
  kind: "hold" | "span";
  phases: readonly number[];
  fps: number;
  carry: { at: readonly number[]; turn: readonly number[] };
  joints: Partial<Record<PosedJoint, readonly number[]>>;
}
export type HeldClipId =
  | "block" | "daze" | "dodgeAhead" | "dodgeBack" | "dodgeSide" | "parry" | "perfect" | "pushed" | "stagger";
export type HeldClips = Record<HeldClipId, HeldClip>;

export interface HeldSample { at: Vec3; turn: Vec3; joints: Partial<Record<PosedJoint, Vec3>> }

const at = (values: readonly number[], i: number, j: number, k: number): Vec3 => ({
  x: values[3 * i]! + (values[3 * j]! - values[3 * i]!) * k,
  y: values[3 * i + 1]! + (values[3 * j + 1]! - values[3 * i + 1]!) * k,
  z: values[3 * i + 2]! + (values[3 * j + 2]! - values[3 * i + 2]!) * k,
});

/** At `time` (s) on the clip's own reference, between its samples. */
export function sampleHeld(clip: HeldClip, time: number): HeldSample {
  const last = clip.carry.at.length / 3 - 1, f = clamp(time * clip.fps, 0, last);
  const i = Math.floor(f), j = Math.min(last, i + 1), k = f - i;
  const joints: HeldSample["joints"] = {};
  for (const [name, values] of Object.entries(clip.joints) as [PosedJoint, readonly number[]][]) {
    joints[name] = at(values, i, j, k);
  }
  return { at: at(clip.carry.at, i, j, k), turn: at(clip.carry.turn, i, j, k), joints };
}

/** A hold's reference time `t` (s) into it: its way in stretched to `inTime`, then its loop, round and round. */
export function holdTime(clip: HeldClip, t: number, inTime = clip.phases[1]!): number {
  const [, settled = 0, end = settled] = clip.phases;
  if (t < inTime) return inTime > 0 ? (settled * t) / inTime : settled;
  const loop = end - settled;
  return loop > 0 ? settled + ((t - inTime) % loop) : settled;
}

/** A span's reference time `share` (0 to 1) through it. */
export const spanTime = (clip: HeldClip, share: number): number => clamp(share, 0, 1) * clip.phases.at(-1)!;

/** The clip's moment, if clips are on; null: draw the motion made in code. */
export function heldAt(id: HeldClipId, how: { t: number; inTime?: number } | { share: number }): HeldSample | null {
  if (!motionClips()) return null;
  const clip = HELD_CLIPS[id];
  return sampleHeld(clip, "share" in how ? spanTime(clip, how.share) : holdTime(clip, how.t, how.inTime));
}

const otherSide = (name: PosedJoint): PosedJoint =>
  (name.endsWith(".R") ? name.replace(/\.R$/, ".L") : name.replace(/\.L$/, ".R")) as PosedJoint;
const flip = (r: Vec3): Vec3 => ({ x: r.x, y: -r.y, z: -r.z });

/** Its body mirrored left for right (a turn or a roll goes the other way). */
export function mirrorBody(s: HeldSample): HeldSample {
  const joints: HeldSample["joints"] = {};
  for (const [name, r] of Object.entries(s.joints) as [PosedJoint, Vec3][]) joints[otherSide(name)] = flip(r);
  return { ...s, joints };
}

/** What's held moved as for the other hand. */
export const mirrorCarry = (s: HeldSample): HeldSample =>
  ({ ...s, at: { x: -s.at.x, y: s.at.y, z: s.at.z }, turn: flip(s.turn) });

/** For the hand on `side`: a clip is written for the right. */
export const forSide = (s: HeldSample, side: 1 | -1): HeldSample => side === 1 ? s : mirrorCarry(mirrorBody(s));

const ZERO: Vec3 = { x: 0, y: 0, z: 0 };
const add = (a: Vec3 | undefined, b: Vec3, k: number): Vec3 =>
  ({ x: (a ?? ZERO).x + b.x * k, y: (a ?? ZERO).y + b.y * k, z: (a ?? ZERO).z + b.z * k });

/** The samples weighted and summed. */
export function mixHeld(parts: readonly (readonly [HeldSample, number])[]): HeldSample {
  const out: HeldSample = { at: ZERO, turn: ZERO, joints: {} };
  for (const [s, k] of parts) {
    out.at = add(out.at, s.at, k);
    out.turn = add(out.turn, s.turn, k);
    for (const [name, r] of Object.entries(s.joints) as [PosedJoint, Vec3][]) out.joints[name] = add(out.joints[name], r, k);
  }
  return out;
}

/**
 * A dodge `share` through it, going `way` (a unit vector in the model's frame, +z ahead): its ahead, back and side
 * clips blended by how much it goes each way; the side clip, made going right, mirrored going left.
 */
export function dodgeAt(share: number, way: Vec2): HeldSample | null {
  const ahead = heldAt("dodgeAhead", { share }), back = heldAt("dodgeBack", { share });
  const side = heldAt("dodgeSide", { share });
  if (!ahead || !back || !side) return null;
  const a = Math.max(0, way.z), b = Math.max(0, -way.z), s = Math.abs(way.x), sum = a + b + s;
  if (sum < 1e-6) return ahead;
  return mixHeld([[ahead, a / sum], [back, b / sum], [way.x < 0 ? mirrorBody(side) : side, s / sum]]);
}

/**
 * Turns `v` by Euler `r` as Babylon does (about z, then x, then y): +x pitches up toward ahead, +y turns ahead toward
 * the right, +z rolls up toward the left.
 */
export function turnBy(v: Vec3, r: Vec3): Vec3 {
  let { x, y, z } = v;
  const cz = Math.cos(r.z), sz = Math.sin(r.z);
  [x, y] = [x * cz - y * sz, x * sz + y * cz];
  const cx = Math.cos(r.x), sx = Math.sin(r.x);
  [y, z] = [y * cx - z * sx, y * sx + z * cx];
  const cy = Math.cos(r.y), sy = Math.sin(r.y);
  [x, z] = [x * cy + z * sy, -x * sy + z * cy];
  return { x, y, z };
}

/** What's held, moved by a sample's carry (`k` of it): about the sword hand `hand`, then along. */
export interface Carried { hand: Vec3; blade: Vec3; edge: Vec3 | null; offHand: Vec3 | null; off: { blade: Vec3; edge: Vec3 } | null }

/**
 * `shield`: a raised shield is the guard, so only it (and its hand) is moved, about that hand; the sword keeps its own
 * guard at the side.
 */
export function carry(held: Carried, s: HeldSample, k = 1, shield = false): Carried {
  const r = { x: s.turn.x * k, y: s.turn.y * k, z: s.turn.z * k };
  const pivot = shield && held.offHand ? held.offHand : held.hand, by = { x: s.at.x * k, y: s.at.y * k, z: s.at.z * k };
  const moved = (p: Vec3): Vec3 => {
    const t = turnBy({ x: p.x - pivot.x, y: p.y - pivot.y, z: p.z - pivot.z }, r);
    return { x: pivot.x + t.x + by.x, y: pivot.y + t.y + by.y, z: pivot.z + t.z + by.z };
  };
  const off = held.off && { blade: turnBy(held.off.blade, r), edge: turnBy(held.off.edge, r) };
  if (shield && held.offHand) return { ...held, offHand: moved(held.offHand), off };
  return {
    hand: moved(held.hand), blade: turnBy(held.blade, r), edge: held.edge && turnBy(held.edge, r),
    offHand: held.offHand && moved(held.offHand), off,
  };
}
