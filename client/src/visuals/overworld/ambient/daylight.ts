/**
 * How lit the warm lights are by the hour: lamps and windows glow from dusk to dawn and are dark by day; a campfire
 * always burns but its glow only carries once the light goes.
 */
import { clamp, smoothstep } from "@infinite-tower/shared";

/**
 * `night`: 0 in daylight to 1 at full night; `glow`: the sky's sunrise/sunset glow (both sky/daylight.ts's). Night only
 * starts once the sun is well down, so the lamps also follow the glow and are lit by the time the sun sets.
 */
export function lampOn(night: number, glow = 0): number {
  const dusk = 0.8 * smoothstep(0.72, 1.2, glow);
  return smoothstep(0.05, 0.55, Math.max(clamp(night, 0, 1), dusk));
}

/** A campfire's pool on the ground: faint by day, full at night. */
export function firePool(night: number): number {
  return 0.22 + 0.78 * smoothstep(0, 0.7, clamp(night, 0, 1));
}

/** The town's window and lantern glow (its emissive texture's level): dimmer than before by day, brighter at night. */
export function townGlow(night: number, glow = 0): number {
  return 0.55 + 1.0 * lampOn(night, glow);
}
