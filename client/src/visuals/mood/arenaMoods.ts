/**
 * The fights' own moods, one a place, each starting from the region's (moods.ts) so an arena looks like where it is,
 * and tuned for a close, low camera: the overworld keeps its own light whatever changes here. Nights are clearly
 * night: a grey-blue moon as the key, a low cool fill, a dark sky behind, colour drained a little by the night grade.
 * Never a blue wash: the fill leans grey, and fighters keep their own colours (toon/plugin.ts).
 */
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { CloudLook } from "../sky/cloudLook.js";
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
  ...day, vignette: day.vignette + 0.4,
  global: { hue: 225, density: 6, saturation }, shadows: { hue: 222, density: 34, saturation: -6 },
  highlights: { hue: 215, density: 6, saturation: -4 },
});

const { meadow, gloam, dust } = MOODS;
const RUINS_GRADE: Grade = {
  ...dust.grade, contrast: 1.18, global: { hue: 38, density: 5, saturation: 10 }, shadows: { hue: 218, density: 30, saturation: 4 },
};
const QUARRY_GRADE: Grade = {
  ...dust.grade, global: { hue: 36, density: 4, saturation: 6 }, shadows: { hue: 220, density: 30, saturation: 5 },
};
/** The mire by day: pale mist, not dusk. */
const MIRE_GRADE: Grade = {
  exposure: 1.12, contrast: 1.12, global: { hue: 95, density: 4, saturation: -4 }, shadows: { hue: 195, density: 26, saturation: 0 },
  highlights: { hue: 55, density: 12, saturation: -4 }, vignette: 1.2,
};
/** Low bright mist with a few torn gaps. */
const MIST: CloudLook = {
  cover: 0.74, baseM: 250, thicknessM: 230, density: 0.05, lit: [0.98, 1, 0.97], shade: [0.74, 0.79, 0.8], shadow: 0.14,
};

export const ARENA_MOODS = {
  clearing: {
    ...meadow,
    moon: { color: rgb(0.7, 0.76, 0.94), intensity: 1, nightFill: 1, skyTint: rgb(1.12, 0.96, 0.7), airTint: rgb(0.62, 0.6, 0.45) },
    nightMost: { intensity: 1.2, nightFill: 1.25 },
    nightGrade: nightOf(meadow.grade, -34),
  },
  // Late warm sun on old stone, cool shade, clear enough air that the groves stand behind one another.
  ruins: {
    ...dust,
    midnight: 1,
    sky: rgb(0.55, 0.66, 0.8), fogDensity: 0.012,
    skyLight: { color: rgb(0.6, 0.68, 0.88), ground: rgb(0.46, 0.38, 0.28), intensity: 0.5 },
    sun: { color: rgb(1, 0.88, 0.72), intensity: 2 },
    grade: RUINS_GRADE,
    moon: { color: rgb(0.81, 0.825, 0.89), intensity: 1, nightFill: 1, skyTint: rgb(1.2, 1.02, 0.76), airTint: rgb(0.66, 0.58, 0.36) },
    nightMost: { intensity: 1.4, nightFill: 1.2 },
    // Its colour kept, under a greyer moon: drained, the three Kobolds' hides ran together and the greatsword's
    // brown was lost beside its steel.
    nightGrade: { ...nightOf(RUINS_GRADE, 8), contrast: 1.28, shadows: { hue: 222, density: 34, saturation: 12 } },
  },
  quarry: {
    ...dust,
    midnight: 1,
    skyLight: { color: rgb(0.6, 0.67, 0.88), ground: rgb(0.44, 0.38, 0.32), intensity: 0.5 },
    // A calmer low sun: the world's drew the walls it grazes at dawn and dusk rust-orange.
    sun: { ...dust.sun, color: rgb(1, 0.88, 0.72), leastShare: 0.8 },
    grade: QUARRY_GRADE,
    moon: { color: rgb(0.74, 0.79, 0.94), intensity: 1, nightFill: 1, skyTint: rgb(1.2, 1.02, 0.76), airTint: rgb(0.58, 0.55, 0.36) },
    nightMost: { intensity: 1.4, nightFill: 1.2 },
    nightGrade: nightOf(QUARRY_GRADE, -22),
  },
  // By day a bog in bright mist; by night the Mistwood's own, as it was: the tints undo the day's paler sky.
  mire: {
    ...gloam,
    midnight: 1,
    sky: rgb(0.6, 0.68, 0.67), fogDensity: 0.024,
    ambient: rgb(0.27, 0.3, 0.3),
    skyLight: { color: rgb(0.62, 0.72, 0.74), ground: rgb(0.3, 0.31, 0.22), intensity: 0.66 },
    sun: { color: rgb(1, 0.93, 0.76), intensity: 1.6 },
    grade: MIRE_GRADE,
    moon: { ...gloam.moon, color: rgb(0.6, 0.7, 1), skyTint: rgb(0.68, 0.81, 0.84), airTint: rgb(0.37, 0.4, 0.42) },
    clouds: MIST,
    nightMost: { intensity: 0.95, nightFill: 1.1 },
    nightGrade: gloam.grade,
  },
} satisfies Record<string, ArenaMood>;
