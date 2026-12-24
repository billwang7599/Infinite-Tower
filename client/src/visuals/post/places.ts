/** How the air sits in each scene (air.ts). Looks, tuned by eye. */
import type { AirSettings } from "./air.js";

/**
 * The overworld's camera looks down from about 15 m, so air from the eye would veil everything evenly: none until a
 * few metres past the player, so the ground, sprites and fires near them keep their colour; the mist is the distance's.
 */
export const OVERWORLD_AIR: AirSettings = {
  thickness: 1.2, falloffM: 4, baseY: 0, sunGain: 1.2, haze: 0.2, dim: 0.2, shafts: 1.6, clearM: 0, clearPastTargetM: 5,
};

/** The arena's camera stands in the air: none within reach, so a foe stays crisp; haze and beams past it. */
export const ARENA_AIR: AirSettings = {
  thickness: 0.7, falloffM: 6, baseY: 0, sunGain: 0.55, haze: 0.25, dim: 0.3, shafts: 1.0, clearM: 9,
  // About 2 cm on the floor, near a texel each way on high: no step of it shows from the close camera, and an ankle's
  // shadow still meets the foot. It widens with the caster's height.
  shadowEdge: 0.0004,
};
