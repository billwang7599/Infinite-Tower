/**
 * Which casters are worth drawing into the sun's shadow map: those whose shade can fall somewhere in the view. A caster
 * darkens what lies down the light from it, so it counts unless all of that, from the caster to the ground, is outside
 * one side of the camera's view. Out on the open land that leaves out half the trees round you.
 */
import type { Vec3 } from "@infinite-tower/shared";

/** A side of the view, its normal pointing in: a point is inside where `normal · p + d >= 0`. */
export interface Side { normal: Vec3; d: number }

/** A light this low over the ground still has its shade followed only so far. */
const MOST_SHADE_M = 80;

/** `centre` and `radiusM`: a ball round the caster. `toLight`: a unit way. */
export function shadesView(sides: readonly Side[], centre: Vec3, radiusM: number, toLight: Vec3): boolean {
  const drop = Math.min(MOST_SHADE_M, (Math.max(centre.y, 0) + radiusM) / Math.max(toLight.y, 0.02));
  for (const { normal: n, d } of sides) {
    const at = n.x * centre.x + n.y * centre.y + n.z * centre.z + d;
    const end = at - drop * (n.x * toLight.x + n.y * toLight.y + n.z * toLight.z);
    if (Math.max(at, end) < -radiusM) return false;
  }
  return true;
}
