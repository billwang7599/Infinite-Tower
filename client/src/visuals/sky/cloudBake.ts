/**
 * When the clouds' picture is baked: a strip a frame into a spare one, while the last two finished ones are shown, the
 * older eased into the newer. Each is drawn where its clouds have drifted since it was begun, so they glide every frame
 * though a whole bake takes a second or two.
 */
import { CLOUD_WIND } from "./cloudField.js";

/** What a bake was begun with. */
export interface BakeStart {
  sec: number;
  eye: { x: number; z: number };
  toLight: { x: number; y: number; z: number };
  shape: readonly [number, number, number, number];
}

/** The rows strip `k` of `strips` covers in a picture `px` high: every row once. */
export function stripRows(k: number, strips: number, px: number): { from: number; count: number } {
  const from = Math.floor((k * px) / strips);
  return { from, count: Math.floor(((k + 1) * px) / strips) - from };
}

/** Where in the layer a bake is taken to lie flat, for its drift: about the middle of its clouds, seen from below. */
const DRIFT_SHARE = 0.25;
export const driftHeightM = (shape: BakeStart["shape"]) => shape[1] + shape[2] * DRIFT_SHARE;

/** How far a bake is out of place by now, in cloud heights: the wind's way since, and the eye's. */
export function bakeShift(b: BakeStart, sec: number, eye: { x: number; z: number }): { x: number; z: number } {
  const h = driftHeightM(b.shape), t = sec - b.sec;
  return { x: (eye.x - b.eye.x - CLOUD_WIND.x * t) / h, z: (eye.z - b.eye.z - CLOUD_WIND.z * t) / h };
}

/** Past any of these the picture is wrong, not just late (a new place, the hour set, back from a long fight). */
const STALE = { shift: 0.25, sunTurnCos: Math.cos((12 * Math.PI) / 180), cover: 0.12, share: 0.25 };

export function bakeStale(b: BakeStart, now: BakeStart): boolean {
  const s = bakeShift(b, now.sec, now.eye), l = b.toLight, n = now.toLight;
  return Math.hypot(s.x, s.z) > STALE.shift || l.x * n.x + l.y * n.y + l.z * n.z < STALE.sunTurnCos
    || Math.abs(b.shape[0] - now.shape[0]) > STALE.cover
    || b.shape.some((v, i) => i > 0 && Math.abs(v - now.shape[i]!) > STALE.share * Math.max(v, 1e-6));
}
