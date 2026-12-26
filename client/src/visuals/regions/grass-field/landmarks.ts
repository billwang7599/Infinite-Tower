import type { Landmark } from "../../overworld/solids/landmarks.js";
import { brokenCart, burntCamp } from "./finds.js";

/** In the north-west corner, off the road: somebody's last camp. */
export const GRASS_FIELD_LANDMARKS: readonly Landmark[] = [
  { rect: { x: -23, z: 18, w: 2, h: 1 }, heightTiles: 1.8, shape: brokenCart },
  { rect: { x: -23, z: 15, w: 2, h: 2 }, heightTiles: 1.3, shape: burntCamp },
];
