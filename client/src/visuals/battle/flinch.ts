import type { Vec3 } from "@infinite-tower/shared";
import type { Impact } from "./impact.js";

/**
 * A struck fighter's body gives where it was hit: the chest bends away from the blow and rolls off its side, the head
 * snapping a little further, then it comes back as the jolt (impact.ts) ends. Drawing only, laid over whatever it is
 * doing: no stun, its attack goes on. It grows with the jolt, so the big blow on a broken guard flinches hardest.
 */
export const FLINCH = {
  /** Radians of chest bend per metre of jolt (a plain hit's jolt, 0.18 m, bends about 13°). */
  radPerM: 1.25,
  /** The head turns this much more than the chest. */
  headShare: 0.6,
  /** Its shape over the jolt: up fast, back slower (the age share is raised to this before the sine). */
  rise: 0.55,
  mostRad: 0.5,
} as const;

export interface Flinch {
  /** Bend about the body's side axis: positive leans back, away from a blow from ahead. */
  backRad: number;
  /** Roll about the body's forward axis: positive rolls toward its right. */
  rollRad: number;
}

export const NO_FLINCH: Flinch = { backRad: 0, rollRad: 0 };

/** The flinch for `impact` on a body facing `yaw` (forward = (sin yaw, cos yaw)), or none. */
export function flinchOf(impact: Impact | undefined, yaw: number): Flinch {
  if (!impact || impact.ageMs < 0 || impact.ageMs >= impact.pushMs) return NO_FLINCH;
  const u = impact.ageMs / impact.pushMs, k = Math.sin(Math.PI * u ** FLINCH.rise);
  const push: Vec3 = impact.push, fx = Math.sin(yaw), fz = Math.cos(yaw);
  // Pushed back (against its facing) it leans back; pushed toward its right it rolls right.
  const back = -(push.x * fx + push.z * fz), right = push.x * fz - push.z * fx;
  const clampRad = (r: number) => Math.max(-FLINCH.mostRad, Math.min(FLINCH.mostRad, r));
  return { backRad: clampRad(back * FLINCH.radPerM * k), rollRad: clampRad(right * FLINCH.radPerM * k) };
}
