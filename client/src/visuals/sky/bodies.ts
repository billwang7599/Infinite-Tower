/**
 * The sun and moon as the light sees them: the day's real path (shared/world/day.ts), turned a little round the sky
 * and drawn a little lower, so the overworld's camera (looking north) sees shadows fall long and to the side of
 * what casts them, not straight behind it. Looks only: the clock, day and night stay the shared ones.
 */
import { clamp, moonAt, sunAt, type Vec3 } from "@infinite-tower/shared";

/** `turnRad`: round the sky, toward the west at noon. `heightShare`: × each body's height above (or below) the horizon. */
export const BODY_PATH = { turnRad: (32 * Math.PI) / 180, heightShare: 0.84 } as const;

function shaped(v: Vec3): Vec3 {
  const alt = Math.asin(clamp(v.y, -1, 1)) * BODY_PATH.heightShare;
  const az = Math.atan2(v.x, v.z) + BODY_PATH.turnRad, flat = Math.cos(alt);
  return { x: flat * Math.sin(az), y: Math.sin(alt), z: flat * Math.cos(az) };
}

export const sunLightAt = (fraction: number): Vec3 => shaped(sunAt(fraction));
export const moonLightAt = (fraction: number): Vec3 => shaped(moonAt(fraction));
