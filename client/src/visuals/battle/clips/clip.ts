import { FIXED_DT, mirrorWay, smoothstep, type SwingData, type SwingDir, type Vec3 } from "@infinite-tower/shared";
import type { PosedJoint } from "../person/pose.js";
import { motionClipsIn } from "./flag.js";
import { SWING_CLIPS } from "./swings.js";

/**
 * A swing made in Blender (art-lab/blender/swing_clips.py), sampled `fps` times a second of its reference swing
 * (`phases`: its start, drive, going live, the end of the live window and its end, in seconds). Written for the right
 * hand, in the root's frame (+x right, +y up, +z ahead): `hand` from the sword shoulder at rest, in arm reaches;
 * `blade` the way it points; `joints` Babylon Euler radians. Each is x, y, z per sample, flat.
 */
export interface SwingClip {
  phases: readonly number[];
  fps: number;
  hand: readonly number[];
  blade: readonly number[];
  joints: Partial<Record<PosedJoint, readonly number[]>>;
}
/**
 * Slashes by attack, then by the way as its swinger sees it, and the stab (whatever its attack); a swing with none
 * keeps the one made in code.
 */
export interface SwingClipSet {
  light: Partial<Record<SwingDir, SwingClip>>;
  heavy: Partial<Record<SwingDir, SwingClip>>;
  stab?: SwingClip;
}
/** One hand's clips, and `two`: one blade in both hands, cuts of its own where both arms reach the hilt. */
export interface SwingClips extends SwingClipSet { two?: SwingClipSet }

export interface ClipSample { hand: Vec3; blade: Vec3; joints: Partial<Record<PosedJoint, Vec3>> }

let clipsOn = typeof location === "undefined" ? true : motionClipsIn(location.search);
export const motionClips = (): boolean => clipsOn;
export const setMotionClips = (on: boolean): void => {
  clipsOn = on;
};

/** The swing's phase boundaries in seconds, always rising so each phase has some length. */
export function swingKnots(swing: Pick<SwingData, "driveAt" | "liveAt" | "liveUntil" | "endAt">): number[] {
  const out = [0];
  for (const step of [swing.driveAt, swing.liveAt, swing.liveUntil, swing.endAt]) {
    out.push(Math.max(step * FIXED_DT, out[out.length - 1]! + FIXED_DT / 4));
  }
  return out;
}

/**
 * The time on the reference swing at `t` (s) into a swing whose phases end at `knots`: a monotone cubic through the
 * boundaries, so each phase lands exactly on the reference's while the speed never jumps between phases.
 */
export function phaseTime(knots: readonly number[], phases: readonly number[], t: number): number {
  const n = knots.length - 1;
  if (t <= knots[0]!) return phases[0]!;
  if (t >= knots[n]!) return phases[n]!;
  const h = (k: number) => knots[k + 1]! - knots[k]!, d = (k: number) => (phases[k + 1]! - phases[k]!) / h(k);
  // Fritsch and Carlson's slopes (as PCHIP): a weighted harmonic mean of the secants either side, never overshooting.
  const slope = (k: number): number => {
    if (k === 0) return d(0);
    if (k === n) return d(n - 1);
    const a = d(k - 1), b = d(k);
    if (a * b <= 0) return 0;
    const ha = h(k - 1), hb = h(k);
    return (3 * (ha + hb)) / ((2 * hb + ha) / a + (hb + 2 * ha) / b);
  };
  let k = 0;
  while (k < n - 1 && t >= knots[k + 1]!) k++;
  const span = h(k), u = (t - knots[k]!) / span, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * phases[k]! + (u3 - 2 * u2 + u) * span * slope(k)
    + (3 * u2 - 2 * u3) * phases[k + 1]! + (u3 - u2) * span * slope(k + 1);
}

const at = (values: readonly number[], i: number, j: number, k: number): Vec3 => ({
  x: values[3 * i]! + (values[3 * j]! - values[3 * i]!) * k,
  y: values[3 * i + 1]! + (values[3 * j + 1]! - values[3 * i + 1]!) * k,
  z: values[3 * i + 2]! + (values[3 * j + 2]! - values[3 * i + 2]!) * k,
});

/** At `time` (s) on the clip's reference swing, between its samples. */
export function sampleClip(clip: SwingClip, time: number): ClipSample {
  const last = clip.hand.length / 3 - 1, f = Math.min(last, Math.max(0, time * clip.fps));
  const i = Math.floor(f), j = Math.min(last, i + 1), k = f - i;
  const b = at(clip.blade, i, j, k), l = Math.hypot(b.x, b.y, b.z) || 1;
  const joints: ClipSample["joints"] = {};
  for (const [name, values] of Object.entries(clip.joints) as [PosedJoint, readonly number[]][]) {
    joints[name] = at(values, i, j, k);
  }
  return { hand: at(clip.hand, i, j, k), blade: { x: b.x / l, y: b.y / l, z: b.z / l }, joints };
}

/**
 * The clip for this swing in this hand (held in both with `twoHanded`), if clips are on and it has one; a left hand
 * plays its way's mirror.
 */
export function clipFor(swing: Pick<SwingData, "attack" | "way">, side: 1 | -1, twoHanded = false): SwingClip | null {
  if (!clipsOn) return null;
  const set = twoHanded ? SWING_CLIPS.two : SWING_CLIPS;
  if (!set) return null;
  if (swing.way === "stab") return set.stab ?? null;
  const way = (side === 1 ? swing.way : mirrorWay(swing.way)) as SwingDir;
  return set[swing.attack][way] ?? null;
}

const flipX = (v: Vec3): Vec3 => ({ x: -v.x, y: v.y, z: v.z });
const otherSide = (name: PosedJoint): PosedJoint =>
  (name.endsWith(".R") ? name.replace(/\.R$/, ".L") : name.replace(/\.L$/, ".R")) as PosedJoint;

function mirrored(s: ClipSample): ClipSample {
  const joints: ClipSample["joints"] = {};
  for (const [name, r] of Object.entries(s.joints) as [PosedJoint, Vec3][]) {
    joints[otherSide(name)] = { x: r.x, y: -r.y, z: -r.z };
  }
  return { hand: flipX(s.hand), blade: flipX(s.blade), joints };
}

const mix = (a: Vec3, b: Vec3, k: number): Vec3 =>
  ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });

/** `k` of the way from `a` to `b` (as the other hand comes onto the grip or leaves it), the blade kept a unit. */
export function mixSamples<S extends ClipSample>(a: S, b: S, k: number): S {
  const blade = mix(a.blade, b.blade, k), l = Math.hypot(blade.x, blade.y, blade.z) || 1;
  const joints: ClipSample["joints"] = {}, still = { x: 0, y: 0, z: 0 };
  for (const name of new Set([...Object.keys(a.joints), ...Object.keys(b.joints)]) as Set<PosedJoint>) {
    joints[name] = mix(a.joints[name] ?? still, b.joints[name] ?? still, k);
  }
  return { ...a, hand: mix(a.hand, b.hand, k), blade: { x: blade.x / l, y: blade.y / l, z: blade.z / l }, joints };
}

/** As the swing made in code (person/pose.ts swingArc): the share of the way from the guard it eases in over. */
const EASE_IN_TIME = 0.1;

/**
 * The clip's pose at the swing's drawn moment (`alpha` through its step), for the hand on `side` (both hands on the
 * hilt with `twoHanded`); `set` eases it in from wherever the arms were. Null with no clip: draw the swing made in
 * code.
 */
export function swingClipPose(
  swing: SwingData, alpha: number, side: 1 | -1, twoHanded = false,
): (ClipSample & { set: number }) | null {
  const clip = clipFor(swing, side, twoHanded);
  if (!clip) return null;
  const s = Math.min(Math.max(0, swing.step - 1 + alpha), swing.endAt);
  const sample = sampleClip(clip, phaseTime(swingKnots(swing), clip.phases, s * FIXED_DT));
  const set = smoothstep(0, Math.min(EASE_IN_TIME / FIXED_DT, Math.max(1, swing.driveAt)), s);
  return { ...(side === 1 ? sample : mirrored(sample)), set };
}

/**
 * As `swingClipPose`, with the other hand `grip` of the way onto the hilt: mixed toward the two-handed cut, which
 * says where the hilt rides (`ownGrip`); with no such cut, the one-handed one (`ownGrip` false: hold the hilt
 * before the chest yourself).
 */
export function grippedClipPose(
  swing: SwingData, alpha: number, side: 1 | -1, grip: number,
): (ClipSample & { set: number; ownGrip: boolean }) | null {
  const one = swingClipPose(swing, alpha, side);
  if (!one) return null;
  const two = grip > 0 ? swingClipPose(swing, alpha, side, true) : null;
  return two ? { ...mixSamples(one, two, grip), ownGrip: true } : { ...one, ownGrip: false };
}
