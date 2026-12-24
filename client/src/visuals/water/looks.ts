/**
 * The world's one water look, from the style sheet's water ramp (shallow #7cc0bd, mid #3f93a3, deep #265f80): calm,
 * a soft pale edge where it meets the bank, the deep ramp in its body. A place's mood lights it (Mistwood's grey
 * light darkens it, never a hand-painted darker water); only how clear it is changes by place.
 */
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Theme } from "@infinite-tower/shared";
import type { WaterLook } from "./water.js";

const hex = (h: string) => Color3.FromHexString(h);
export const WATER_RAMP = { shallow: hex("#7cc0bd"), mid: hex("#3f93a3"), deep: hex("#265f80") } as const;

const CLEAR: WaterLook = {
  // Little colour of its own: river water, greener and greyer than the ramp's deep blue; the blue it shows is the sky's.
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
    ...CLEAR, body: new Color3(0.17, 0.22, 0.16), bed: new Color3(0.34, 0.34, 0.2), absorb: new Color3(2.6, 2.3, 2.9),
    murkPerTile: 2.6, reflectivity: 0.55, rippleSlope: 0.09, waveHeightTiles: 0.004, foamTiles: 0,
    scum: { color: new Color3(0.36, 0.42, 0.18), share: 0.46 },
  },
};

/** A town basin (the fountain's): still, shallow, its bank everywhere just out of reach of foam. */
export const BASIN: WaterLook = {
  ...CLEAR, body: new Color3(0.2, 0.42, 0.46), bed: new Color3(0.62, 0.72, 0.68), absorb: new Color3(1.5, 0.6, 0.6),
  reflectivity: 0.32, rippleSlope: 0.14, waveHeightTiles: 0, foamTiles: 0,
};
