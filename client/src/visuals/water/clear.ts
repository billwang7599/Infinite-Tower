import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { WaterLook } from "./water.js";

/** The one water every place starts from (looks.ts). */
export const CLEAR: WaterLook = {
  // Little colour of its own: river water, green and grey; the blue it shows is the sky's.
  body: new Color3(0.09, 0.24, 0.27),
  murkPerTile: 1.3,
  reflectivity: 0.24,
  glint: new Color3(1.15, 1.1, 1),
  // Gentle: steeper ripples mirrored the sky as a bright web of lines over all the water.
  rippleSlope: 0.13,
  waveHeightTiles: 0.012,
  foam: new Color3(0.8, 0.9, 0.88),
  foamTiles: 0.24,
  // Red goes first, then blue: a pale silty green over the shelf, deepening to the body's own colour.
  absorb: new Color3(2.6, 1.7, 1.9),
  bed: new Color3(0.46, 0.62, 0.48),
};
