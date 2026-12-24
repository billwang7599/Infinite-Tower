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
  body: WATER_RAMP.deep,
  murkPerTile: 1.3,
  reflectivity: 0.1,
  glint: new Color3(1.15, 1.1, 1),
  // Gentle: steeper ripples mirrored the sky as a bright web of lines over all the water.
  rippleSlope: 0.13,
  waveHeightTiles: 0.012,
  foam: new Color3(0.8, 0.9, 0.88),
  foamTiles: 0.24,
  // Red goes first, then green: shallows read as the ramp's pale teal, deep water as its blue.
  absorb: new Color3(1.1, 0.45, 0.36),
  bed: WATER_RAMP.shallow,
};

export const WATER_LOOKS: Record<Theme, WaterLook> = {
  "grass-field": CLEAR,
  kingdom: CLEAR,
  quarry: { ...CLEAR, murkPerTile: 1.1, rippleSlope: 0.2, waveHeightTiles: 0.006 },
  mistwood: { ...CLEAR, murkPerTile: 2.6, reflectivity: 0.14, rippleSlope: 0.16, waveHeightTiles: 0.006, foamTiles: 0.1 },
};

/** A town basin (the fountain's): still, shallow, its bank everywhere just out of reach of foam. */
export const BASIN: WaterLook = { ...CLEAR, rippleSlope: 0.18, waveHeightTiles: 0, foamTiles: 0 };
