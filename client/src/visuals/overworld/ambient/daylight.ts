/**
 * How lit the warm lights are by the hour: lamps and windows glow from dusk to dawn and are dark by day; a campfire
 * always burns but its glow only carries once the light goes.
 */
import { clamp, smoothstep } from "@infinite-tower/shared";
import { fireLevel } from "../../sky/fireLight.js";

/** The share of a campfire's pool left in full daylight: a warm touch round the stones, no more. */
export const FIRE_POOL_BY_DAY = 0.08;

/**
 * `night`: 0 in daylight to 1 at full night; `glow`: the sky's sunrise/sunset glow (both sky/daylight.ts's). Night only
 * starts once the sun is well down, so the lamps also follow the glow and are lit by the time the sun sets.
 */
export function lampOn(night: number, glow = 0): number {
  const dusk = 0.8 * smoothstep(0.72, 1.2, glow);
  return smoothstep(0.05, 0.55, Math.max(clamp(night, 0, 1), dusk));
}

/** A campfire's pool on the ground: barely there by day, rising through dusk with the fire's own light, full at night. */
export function firePool(night: number, glow = 0): number {
  return fireLevel(FIRE_POOL_BY_DAY, night, glow);
}

/** The town's window and lantern glow (its emissive texture's level): dimmer than before by day, brighter at night. */
export function townGlow(night: number, glow = 0): number {
  return 0.55 + 1.0 * lampOn(night, glow);
}
