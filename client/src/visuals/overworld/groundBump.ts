/** The sun's slope (the tangent of its elevation) at which the ground's bumps show at their full `GroundLook` strength:
 * about the noon sun's. */
const FULL_SLOPE = 1.2;

/**
 * × the ground's bumps under a sun or moon at `lightHeight` (the sine of its elevation). A tilt changes flat ground's
 * light by the tilt over the light's slope, so a low sun drew the land's gentle roll as dark waves all over the
 * quarry's floor at dusk. Scaled by that slope, the bumps show as strongly at any hour as at noon.
 */
export function bumpUnder(lightHeight: number): number {
  const h = Math.min(Math.max(lightHeight, 0), 1), slope = h / Math.max(Math.sqrt(1 - h * h), 1e-6);
  return Math.min(1, slope / FULL_SLOPE);
}
