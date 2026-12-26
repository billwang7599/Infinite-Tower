/**
 * A beast's drawn flinch from a blow: its body thrown the way the blow pushed it, then back, with a little rebound.
 * Drawing only: the rules have no knockback or stun. A spring, so blows on top of each other never make it jump.
 */
import type { Impact } from "../battle/impact.js";

/** `x`: thrown to its right (+) or left; `z`: ahead (+) or back; together never past 1. */
export interface Flinch { x: number; z: number; px: number; pz: number; vx: number; vz: number; seen: object | null }
export const newFlinch = (): Flinch => ({ x: 0, z: 0, px: 0, pz: 0, vx: 0, vz: 0, seen: null });

/** A blow as the arena saw it: `key` tells one blow from the next; x, z its push on the ground (world). */
export interface Blow { key: object; x: number; z: number }

/** Of a body's impact in the arena (battle/impact.ts), the blow, or null. */
export const blowOf = (impact: Impact | undefined): Blow | null =>
  impact ? { key: impact, x: impact.push.x, z: impact.push.z } : null;

const RATE = 2 * Math.PI * 2.4;
const DAMPING = 0.6;
/** The kick a blow gives, so a lone blow peaks near 1. */
const KICK = 44;
/** The drawn flinch eases after the spring's, so a blow's first frame is a start, not a pop. */
const EASE_RATE = 32;

/** `yaw`: the body's facing (core/math.ts). */
export function feelBlow(f: Flinch, blow: Blow | null, yaw: number, dt: number): void {
  if (blow && blow.key !== f.seen) {
    f.seen = blow.key;
    const len = Math.hypot(blow.x, blow.z);
    // A push straight down or nil: thrown back.
    const wx = len > 1e-6 ? blow.x / len : -Math.sin(yaw), wz = len > 1e-6 ? blow.z / len : -Math.cos(yaw);
    f.vx += (wx * Math.cos(yaw) - wz * Math.sin(yaw)) * KICK;
    f.vz += (wx * Math.sin(yaw) + wz * Math.cos(yaw)) * KICK;
  }
  const step = Math.min(dt, 1 / 30);
  const ease = 1 - Math.exp(-EASE_RATE * dt);
  for (const [d, p, v] of [["x", "px", "vx"], ["z", "pz", "vz"]] as const) {
    f[v] += (-RATE * RATE * f[p] - 2 * DAMPING * RATE * f[v]) * step;
    f[p] += f[v] * step;
    f[d] += (f[p] - f[d]) * ease;
  }
  const len = Math.hypot(f.x, f.z);
  if (len > 1) {
    f.x /= len;
    f.z /= len;
  }
}
