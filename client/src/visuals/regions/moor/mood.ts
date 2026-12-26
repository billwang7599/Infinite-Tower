import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { CloudLook } from "../../sky/cloudLook.js";
import type { SkyLook } from "../../sky/sky.js";

const rgb = (r: number, g: number, b: number) => new Color3(r, g, b);

/**
 * High and windswept: a pale, quick sky over dark heather, colour kept low, the light coming and going.
 */
export const MOOR_MOOD: SkyLook = {
  sky: rgb(0.54, 0.6, 0.68),
  fogDensity: 0.0165,
  ambient: rgb(0.27, 0.29, 0.33),
  skyLight: { color: rgb(0.6, 0.68, 0.84), ground: rgb(0.32, 0.28, 0.28), intensity: 0.6 },
  sun: { color: rgb(1, 0.9, 0.76), intensity: 1.7 },
  moon: { color: rgb(0.74, 0.79, 0.92), intensity: 0.85, nightFill: 1.15, skyTint: rgb(1.3, 1.08, 0.74),
    airTint: rgb(1.18, 1.04, 0.72), fight: { intensity: 1.1, nightFill: 1.5 } },
  grade: {
    exposure: 1.1, contrast: 1.15,
    global: { hue: 300, density: 3, saturation: -8 },
    shadows: { hue: 225, density: 30, saturation: 2 },
    highlights: { hue: 46, density: 14, saturation: 0 },
    vignette: 1.5,
  },
  noon: 1.95,
  midnight: 1.6,
};

export const MOOR_CLOUDS: CloudLook = {
  cover: 0.68, baseM: 320, thicknessM: 300, density: 0.055, lit: [0.96, 0.96, 0.95], shade: [0.6, 0.64, 0.74],
  shadow: 0.42,
};
