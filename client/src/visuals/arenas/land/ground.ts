import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Vec2, WorldMap } from "@infinite-tower/shared";
import { groundColor } from "../../overworld/farLand.js";

const STEP_TILES = 2, REACH_TILES = 6;

/** The mean colour of the ground a fight is on. */
export function groundNear(map: WorldMap, at: Vec2): Color3 {
  const sum = new Color3(0, 0, 0);
  let n = 0;
  for (let dx = -REACH_TILES; dx <= REACH_TILES; dx += STEP_TILES) {
    for (let dz = -REACH_TILES; dz <= REACH_TILES; dz += STEP_TILES) {
      const [r, g, b] = groundColor(map, at.x + dx, at.z + dz);
      sum.addInPlaceFromFloats(r, g, b);
      n++;
    }
  }
  return sum.scaleInPlace(1 / n);
}
