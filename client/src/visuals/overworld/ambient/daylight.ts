/**
 * How lit the warm lights are by the hour: lamps and windows glow from dusk to dawn and are dark by day; a campfire
 * always burns but its glow only carries once the light goes.
 */
import { clamp, smoothstep } from "@infinite-tower/shared";

/** `night`: 0 in daylight to 1 at full night (sky/daylight.ts's `night`). */
export function lampOn(night: number): number {
  return smoothstep(0.05, 0.55, clamp(night, 0, 1));
}

/** A campfire's pool on the ground: faint by day, full at night. */
export function firePool(night: number): number {
  return 0.22 + 0.78 * smoothstep(0, 0.7, clamp(night, 0, 1));
}

/** The town's window and lantern glow (its emissive texture's level): dimmer than before by day, brighter at night. */
export function townGlow(night: number): number {
  return 0.55 + 1.0 * lampOn(night);
}
