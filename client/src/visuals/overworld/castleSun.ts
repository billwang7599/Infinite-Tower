/**
 * The sun on the Castle Ward's stone. The low sun at dawn and dusk is a deep orange: a wall facing it squarely sums
 * past the light's clamp and draws in its own paint, but one it lights at a slant (or through the thin light its shadow
 * keeps) stays under the clamp and takes its colour, rust-orange brick cut hard against the sand-coloured stone beside
 * it. On the castle the low sun is calmed to a near-white of the same brightness; one at the noon sun's warmth or less is
 * left as it is, so the day doesn't change.
 */
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { withLeastShare } from "../sky/lights.js";

/** `noon`: a sun whose weakest channel is at least this share of its strongest (the noon sun's) is left alone; `low`:
 * the share a sun at `lowFrom` or warmer is lifted to, and between them by how much warmer than noon it is. */
export const CASTLE_SUN = { noon: 0.76, low: 0.95, lowFrom: 0.6 };

export function castleSunColor(sun: Color3): Color3 {
  const hi = Math.max(sun.r, sun.g, sun.b), share = hi > 0 ? Math.min(sun.r, sun.g, sun.b) / hi : 1;
  if (share >= CASTLE_SUN.noon) return sun;
  const w = Math.min(1, (CASTLE_SUN.noon - share) / (CASTLE_SUN.noon - CASTLE_SUN.lowFrom));
  return withLeastShare(sun, share + (CASTLE_SUN.low - share) * w);
}

export const castleSunOf = (sun: Color3, out: Color3): Color3 => out.copyFrom(castleSunColor(sun));

/** How far (radians) a light's colour may lie from the sun's and still be taken for it: float rounding only, so no other
 * light (castleSun.test.ts keeps them ten times further) is mistaken for it. */
export const CASTLE_SUN_MATCH = 1e-4;

/** The sky's body as sky.ts leaves it: its colour, and whether it's the sun (not the moon) this frame. */
export interface SkyBody { diffuse: Color3; metadata?: unknown }

/** The colour the castle's material looks for this frame: the sun's, only while it changes it; never the moon's. */
export function castleSunFrom(body: SkyBody | null): Color3 | null {
  if (!body || (body.metadata as { sun?: boolean } | undefined)?.sun !== true) return null;
  const sun = body.diffuse;
  if (Math.max(sun.r, sun.g, sun.b) <= 0 || castleSunColor(sun) === sun) return null;
  return sun;
}
