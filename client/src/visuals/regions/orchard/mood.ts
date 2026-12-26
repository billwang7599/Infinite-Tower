import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { CloudLook } from "../../sky/cloudLook.js";
import type { SkyLook } from "../../sky/sky.js";

const rgb = (r: number, g: number, b: number) => new Color3(r, g, b);

/**
 * Warm and golden: an autumn afternoon that never quite ends, a low amber sun through turning leaves, thin haze between
 * the rows.
 */
export const ORCHARD_MOOD: SkyLook = {
  sky: rgb(0.77, 0.71, 0.66),
  fogDensity: 0.016,
  ambient: rgb(0.31, 0.29, 0.3),
  skyLight: { color: rgb(0.66, 0.71, 0.86), ground: rgb(0.46, 0.34, 0.2), intensity: 0.54 },
  sun: { color: rgb(1, 0.81, 0.54), intensity: 2.15, leastShare: 0.62 },
  moon: { color: rgb(0.74, 0.76, 0.9), intensity: 0.8, nightFill: 1.15, skyTint: rgb(1.3, 1.08, 0.7),
    airTint: rgb(1.16, 1.02, 0.66), fight: { intensity: 1.2, nightFill: 1.6 } },
  grade: {
    exposure: 1.08, contrast: 1.13,
    global: { hue: 38, density: 8, saturation: 12 },
    shadows: { hue: 215, density: 26, saturation: 6 },
    highlights: { hue: 42, density: 16, saturation: 6 },
    vignette: 1.3,
  },
  noon: 1.95,
  midnight: 1.3,
};

export const ORCHARD_CLOUDS: CloudLook = {
  cover: 0.4, baseM: 460, thicknessM: 240, density: 0.045, lit: [1.1, 0.99, 0.84], shade: [0.74, 0.69, 0.74],
  shadow: 0.26,
};
