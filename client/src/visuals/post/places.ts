/** How the air sits in each scene (air.ts). Looks, tuned by eye: plan/agent-picks.md. */
import type { AirSettings } from "./air.js";

/** The overworld's camera looks down from about 15 m: a deeper mist over the ground, shafts from canopy to grass. */
export const OVERWORLD_AIR: AirSettings = {
  thickness: 1.5, falloffM: 6, baseY: 0, sunGain: 2.4, haze: 0.35, dim: 0.25, shafts: 2.4, clearM: 0,
};

/** The arena's camera stands in the air: none within reach, so a foe stays crisp; haze and beams past it. */
export const ARENA_AIR: AirSettings = {
  thickness: 0.9, falloffM: 6, baseY: 0, sunGain: 1.4, haze: 0.3, dim: 0.3, shafts: 1.8, clearM: 7,
};
