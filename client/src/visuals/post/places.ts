/** How the air sits in each scene (air.ts). Looks, tuned by eye: plan/agent-picks.md. */
import type { AirSettings } from "./air.js";

/** The overworld's camera looks down from about 15 m: a low mist over the ground, a long way to the haze. */
export const OVERWORLD_AIR: AirSettings = {
  thickness: 1, falloffM: 5, baseY: 0, sunGain: 3, haze: 0.35, dim: 0.35, shafts: 1.6,
};

/** The arena's camera stands in the air: thinner, so a foe a few metres off stays crisp. */
export const ARENA_AIR: AirSettings = {
  thickness: 0.8, falloffM: 6, baseY: 0, sunGain: 3, haze: 0.3, dim: 0.3, shafts: 1.6,
};
