import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { CloudLook } from "../../sky/cloudLook.js";
import type { SkyLook } from "../../sky/sky.js";

const rgb = (r: number, g: number, b: number) => new Color3(r, g, b);

/**
 * Pale and hushed: silver light with hardly a shadow, thin white air, as if the colour had never been filled in.
 */
export const LOOMSEND_MOOD: SkyLook = {
  sky: rgb(0.76, 0.8, 0.85),
  fogDensity: 0.024,
  ambient: rgb(0.36, 0.37, 0.4),
  skyLight: { color: rgb(0.74, 0.8, 0.92), ground: rgb(0.46, 0.46, 0.48), intensity: 0.6 },
  sun: { color: rgb(1, 0.95, 0.88), intensity: 1.5 },
  moon: { color: rgb(0.8, 0.84, 0.95), intensity: 0.85, nightFill: 1.05, skyTint: rgb(1.26, 1.1, 0.82),
    airTint: rgb(1.14, 1.04, 0.78), fight: { intensity: 1.05, nightFill: 1.3 } },
  grade: {
    exposure: 1.16, contrast: 1.08,
    global: { hue: 220, density: 3, saturation: -34 },
    shadows: { hue: 230, density: 24, saturation: -4 },
    highlights: { hue: 55, density: 8, saturation: -8 },
    vignette: 1.2,
  },
  noon: 1.6,
  midnight: 1.35,
};

export const LOOMSEND_CLOUDS: CloudLook = {
  cover: 0.78, baseM: 300, thicknessM: 160, density: 0.035, lit: [1.0, 1.0, 1.0], shade: [0.84, 0.86, 0.92],
  shadow: 0.1,
};
