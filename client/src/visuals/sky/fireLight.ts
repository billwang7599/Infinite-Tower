/**
 * How strongly a fire's point light burns by the hour. A campfire always burns, but by day the sun drowns it: what's
 * left is a small warm heart round the flame. Its light only carries once the light goes, as the lamps' does
 * (overworld/ambient/daylight.ts's lampOn): from the sunset glow, full by night.
 */
import { clamp, smoothstep } from "@infinite-tower/shared";

/**
 * The share of a light's intensity it throws: `dayShare` in full daylight, rising to 1 by night; `night` and `glow`
 * are sky/daylight.ts's. A light with no `dayShare` (an arena's lantern) burns the same at every hour.
 */
export function fireLevel(dayShare: number | undefined, night: number, glow = 0): number {
  if (dayShare === undefined) return 1;
  const dusk = 0.8 * smoothstep(0.72, 1.2, glow);
  return dayShare + (1 - dayShare) * smoothstep(0.05, 0.55, Math.max(clamp(night, 0, 1), dusk));
}
