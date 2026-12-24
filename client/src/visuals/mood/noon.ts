import { smoothstep } from "@infinite-tower/shared";
import type { SkyLook } from "../sky/sky.js";
import type { Grade } from "./grade.js";

/** The sun's height, degrees, from which a look's `noon` exposure starts coming in, and where it's whole. */
const HIGH_SUN_DEG = [16, 38] as const;

/**
 * A place's grade on the overworld with the sun `altDeg` up. A material's light stops at 1, so once the sun is well up
 * the ground can't take more of it: noon drew no brighter than dusk. A look's `noon` opens the exposure by day instead.
 */
export function gradeUnder(look: Pick<SkyLook, "grade" | "noon">, altDeg: number): Grade {
  const lift = 1 + ((look.noon ?? 1) - 1) * smoothstep(HIGH_SUN_DEG[0], HIGH_SUN_DEG[1], altDeg);
  return lift === 1 ? look.grade : { ...look.grade, exposure: look.grade.exposure * lift };
}
