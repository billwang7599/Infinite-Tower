/**
 * The fights' own moods, one a place, each starting from the region's (moods.ts) so an arena looks like where it is,
 * and tuned for a close, low camera: the overworld keeps its own light whatever changes here. Nights are clearly
 * night: a grey-blue moon as the key, a low cool fill, a dark sky behind, colour drained a little by the night grade.
 * Never a blue wash: the fill leans grey, and fighters keep their own colours (toon/plugin.ts).
 */
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { SkyLook } from "../sky/sky.js";
import type { Grade } from "./grade.js";
import { MOODS } from "./moods.js";

/** An arena's mood: with the most its nights may be lit, whatever region it's in, and its grade at night. */
export interface ArenaMood extends SkyLook {
  nightMost: { intensity: number; nightFill: number };
  nightGrade: Grade;
}

const rgb = (r: number, g: number, b: number) => new Color3(r, g, b);

/** The night's grade from the day's: less colour (greens most of all look lit), bluer shadows, closer corners. */
const nightOf = (day: Grade, saturation: number): Grade => ({
  ...day, contrast: day.contrast + 0.04, vignette: day.vignette + 0.6,
  global: { hue: 225, density: 6, saturation }, shadows: { hue: 222, density: 34, saturation: -6 },
  highlights: { hue: 215, density: 6, saturation: -4 },
});

const { meadow, gloam, dust } = MOODS;

export const ARENA_MOODS = {
  clearing: {
    ...meadow,
    moon: { color: rgb(0.7, 0.76, 0.94), intensity: 1, nightFill: 1, skyTint: rgb(1.12, 0.96, 0.7), airTint: rgb(0.62, 0.6, 0.45) },
    nightMost: { intensity: 1.2, nightFill: 1.1 },
    nightGrade: nightOf(meadow.grade, -34),
  },
  ruins: {
    ...dust,
    moon: { color: rgb(0.74, 0.79, 0.94), intensity: 1, nightFill: 1, skyTint: rgb(1.2, 1.02, 0.76), airTint: rgb(0.66, 0.58, 0.36) },
    nightMost: { intensity: 1.4, nightFill: 1.05 },
    nightGrade: nightOf(dust.grade, -26),
  },
  quarry: {
    ...dust,
    moon: { color: rgb(0.74, 0.79, 0.94), intensity: 1, nightFill: 1, skyTint: rgb(1.2, 1.02, 0.76), airTint: rgb(0.58, 0.55, 0.36) },
    nightMost: { intensity: 1.4, nightFill: 1.05 },
    nightGrade: nightOf(dust.grade, -22),
  },
  // Its night already reads as one.
  mire: { ...gloam, nightMost: { intensity: 0.95, nightFill: 1.1 }, nightGrade: gloam.grade },
} satisfies Record<string, ArenaMood>;
