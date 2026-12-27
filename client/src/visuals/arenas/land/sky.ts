import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { TILE_M, type Theme } from "@infinite-tower/shared";
import { fightMood } from "../../mood/fightMood.js";
import { turfColor } from "../../overworld/farLand.js";
import type { SkyLook } from "../../sky/sky.js";

/** A fight's sky: its land's, the air as thick over a metre as it was over the tile it's now part of. `floor`: most of
 * the ground in view (its turf, if left out), so the evening's light is lifted to draw it as bright as at midnight. */
export function arenaSky(theme: Theme, floor?: Color3): SkyLook {
  const mood = fightMood(theme), [r, g, b] = turfColor(theme);
  return { ...mood, fogDensity: mood.fogDensity / TILE_M, floor: floor ?? new Color3(r, g, b) };
}
