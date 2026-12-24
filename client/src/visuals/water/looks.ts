/**
 * The world's one water look: river water with little colour of its own, pale over the shelf, deeper out, mirroring
 * the sky and the banks. A place's mood lights it (never a hand-painted darker water); only how clear it is changes by
 * place, and Mistwood's bog has a film on it.
 */
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Theme } from "@infinite-tower/shared";
import type { WaterLook } from "./water.js";


const CLEAR: WaterLook = {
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

export const WATER_LOOKS: Record<Theme, WaterLook> = {
  "grass-field": CLEAR,
  kingdom: CLEAR,
  quarry: { ...CLEAR, murkPerTile: 1.1, rippleSlope: 0.2, waveHeightTiles: 0.006 },
  mistwood: {
    ...CLEAR, body: new Color3(0.08, 0.19, 0.19), bed: new Color3(0.24, 0.3, 0.2), absorb: new Color3(2.6, 2.3, 2.9),
    murkPerTile: 2.6, reflectivity: 0.46, rippleSlope: 0.09, waveHeightTiles: 0.004, foamTiles: 0,
    scum: { color: new Color3(0.27, 0.32, 0.17), share: 0.42 },
  },
};

/** A town basin (the fountain's): still, shallow, its bank everywhere just out of reach of foam. */
export const BASIN: WaterLook = {
  ...CLEAR, body: new Color3(0.2, 0.42, 0.46), bed: new Color3(0.62, 0.72, 0.68), absorb: new Color3(1.5, 0.6, 0.6),
  reflectivity: 0.32, rippleSlope: 0.14, waveHeightTiles: 0, foamTiles: 0,
};
