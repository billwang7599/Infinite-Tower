import { smoothstep } from "@infinite-tower/shared";
import type { SkyLook } from "../sky/sky.js";
import type { Grade } from "./grade.js";

/** The sun's height, degrees, from which noon's own look starts coming in, and where it's whole. */
const HIGH_SUN_DEG = [16, 38] as const;
/** The share of a mood's vignette noon takes off: dark corners read as a dull day over sunlit grass. */
const NOON_VIGNETTE_OFF = 0.5;

/** How far into noon's own look the sun `altDeg` up is, 0 (dusk, night, dawn) to 1. */
export const highSun = (altDeg: number): number => smoothstep(HIGH_SUN_DEG[0], HIGH_SUN_DEG[1], altDeg);

/**
 * A place's grade on the overworld with the sun `altDeg` up. A material's light stops at 1, so once the sun is well up
 * the ground can't take more of it: noon drew no brighter than dusk. A look's `noon` opens the exposure by day instead,
 * and its corners clear.
 */
export function gradeUnder(look: Pick<SkyLook, "grade" | "noon">, altDeg: number): Grade {
  const { grade, noon = 1 } = look, k = highSun(altDeg);
  if (noon === 1 || k === 0) return grade;
  return { ...grade, exposure: grade.exposure * (1 + (noon - 1) * k), vignette: grade.vignette * (1 - NOON_VIGNETTE_OFF * k) };
}
