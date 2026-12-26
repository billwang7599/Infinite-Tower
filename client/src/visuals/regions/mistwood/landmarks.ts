import { Geo } from "../../overworld/solids/geo.js";
import type { Landmark } from "../../overworld/solids/landmarks.js";
import { grounded, lean } from "../mere/built/kit.js";
import { standing } from "../moor/stones.js";
import { brokenArch } from "./finds.js";

/** The ring in the south-west wood: each stone's tile, its height and its width, turned to face the middle. Each is a
 * hair short of its tile, so every spot is one landmark's. */
const RING = [
  [-19, -13, 2, 0.4], [-17, -13, 1.5, 0.44], [-20, -14, 2.3, 0.38], [-16, -14, 1.8, 0.42], [-19, -15, 1.4, 0.45], [-17, -15, 2.1, 0.38],
  [-20, -16, 1.1, 0.42],
] as const;
const MIDDLE = { x: -17.5, z: -13.5 };

const one = (rand: () => number, high: number, wide: number, yaw: number): Geo => {
  const g = new Geo();
  standing(g, rand, 0, 0, high, wide, yaw);
  return g;
};

export const MISTWOOD_LANDMARKS: readonly Landmark[] = [
  ...RING.map(([x, z, high, wide]): Landmark => ({
    rect: { x, z, w: 0.96, h: 0.96 }, heightTiles: Math.ceil(high * 1.3), shape: (rand) => one(rand, high, wide, Math.atan2(x + 0.5 - MIDDLE.x, z + 0.5 - MIDDLE.z)),
  })),
  // The one that leans, alone among its flowers.
  { rect: { x: -18, z: 15, w: 1, h: 1 }, heightTiles: 3, shape: (rand) => grounded(lean(one(rand, 2.5, 0.42, 0.2), 0.16, -0.04)) },
  { rect: { x: 1, z: -17, w: 3, h: 1 }, heightTiles: 3, shape: brokenArch },
];
