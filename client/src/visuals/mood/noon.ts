import { smoothstep } from "@infinite-tower/shared";
import type { SkyLook } from "../sky/sky.js";
import type { Grade } from "./grade.js";

/** The sun's height, degrees, from which the day's own look starts coming in, and where it's whole: by late afternoon,
 * so the golden hour is a bright one. */
const HIGH_SUN_DEG = [1, 20] as const;
/** The share of a mood's vignette noon takes off: dark corners read as a dull day over sunlit grass. */
const NOON_VIGNETTE_OFF = 0.5;

/** How far into the day's own look the sun `altDeg` up is, 0 (night) to 1. */
export const highSun = (altDeg: number): number => smoothstep(HIGH_SUN_DEG[0], HIGH_SUN_DEG[1], altDeg);

/** How far under the horizon the sun is when the night's own exposure is whole, degrees. */
const NIGHT_SUN_DEG = -6;

/** × the exposure with the sun `altDeg` up (or down). */
export const dayOpening = ({ noon = 1, midnight = 1 }: Pick<SkyLook, "noon" | "midnight">, altDeg: number): number =>
  1 + (noon - 1) * highSun(altDeg) + (midnight - 1) * (1 - smoothstep(NIGHT_SUN_DEG, HIGH_SUN_DEG[0], altDeg));

/**
 * A place's grade with the sun `altDeg` up. A material's light stops at 1, so a sunlit day can't be drawn much brighter
 * than a moonlit night by its light alone, and its shade is deep: a look's `noon` opens the exposure by day instead, and
 * its corners clear.
 */
export function gradeUnder(look: Pick<SkyLook, "grade" | "noon" | "midnight">, altDeg: number): Grade {
  const { grade, noon = 1 } = look, open = dayOpening(look, altDeg), clear = noon === 1 ? 0 : NOON_VIGNETTE_OFF * highSun(altDeg);
  if (open === 1 && clear === 0) return grade;
  return { ...grade, exposure: grade.exposure * open, vignette: grade.vignette * (1 - clear) };
}
