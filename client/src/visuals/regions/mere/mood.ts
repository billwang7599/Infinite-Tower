import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { CloudLook } from "../../sky/cloudLook.js";
import type { SkyLook } from "../../sky/sky.js";

const rgb = (r: number, g: number, b: number) => new Color3(r, g, b);

/**
 * Wide and clear: a big sky over still water, cool bright air, the far shore pale.
 */
export const MERE_MOOD: SkyLook = {
  sky: rgb(0.6, 0.74, 0.86),
  fogDensity: 0.0125,
  ambient: rgb(0.27, 0.32, 0.37),
  skyLight: { color: rgb(0.6, 0.77, 0.98), ground: rgb(0.3, 0.36, 0.32), intensity: 0.62 },
  sun: { color: rgb(1, 0.95, 0.86), intensity: 2 },
  moon: { color: rgb(0.7, 0.77, 0.92), intensity: 0.85, nightFill: 1.05, skyTint: rgb(1.28, 1.04, 0.68),
    airTint: rgb(1.2, 1.05, 0.7), fight: { intensity: 1.05, nightFill: 1.15 } },
  grade: {
    exposure: 1.1, contrast: 1.1,
    global: { hue: 190, density: 4, saturation: 4 },
    shadows: { hue: 205, density: 28, saturation: 8 },
    highlights: { hue: 52, density: 8, saturation: 2 },
    vignette: 1,
  },
  noon: 2.05,
  midnight: 1.15,
};

export const MERE_CLOUDS: CloudLook = {
  cover: 0.34, baseM: 520, thicknessM: 340, density: 0.05, lit: [1.04, 1.04, 1.02], shade: [0.64, 0.74, 0.86],
  shadow: 0.3,
};
