import type { Landmark } from "../../overworld/solids/landmarks.js";
import { belfryGable, belfryTower } from "./built/belfry.js";
import { drownedLane, drownedRoof, drownedStones } from "./built/drowned.js";
import { bellRope, boatWithNoRope, fishingHut, koboldTally, netRack, reedStooks, upturnedBoat, wayPost } from "./built/shore.js";

/** Most stand on water tiles: nobody walks there, and the lake is drawn round their feet. */
export const LONG_MERE_LANDMARKS: readonly Landmark[] = [
  { rect: { x: -1, z: 2, w: 4, h: 4 }, heightTiles: 9.1, shape: belfryTower, far: true },
  { rect: { x: 3, z: 3, w: 5, h: 1 }, heightTiles: 4.8, shape: belfryGable, far: true },
  { rect: { x: 4, z: -6, w: 5, h: 2 }, heightTiles: 0.9, shape: drownedStones },
  { rect: { x: -16, z: 2, w: 9, h: 3 }, heightTiles: 1, shape: drownedLane },
  { rect: { x: -7, z: 2, w: 5, h: 4 }, heightTiles: 2.5, shape: drownedRoof({ x: 2.2, z: 1.75 }, 1.65, 0.58) },
  { rect: { x: 12, z: 3, w: 4, h: 3 }, heightTiles: 1.9, shape: drownedRoof({ x: 1.7, z: 1.3 }, 1.05, 0.35) },
  { rect: { x: 7, z: 7, w: 3, h: 2 }, heightTiles: 1, shape: boatWithNoRope },
  { rect: { x: -27, z: 1, w: 3, h: 2 }, heightTiles: 0.7, shape: upturnedBoat },
  { rect: { x: -11, z: 1, w: 1, h: 1 }, heightTiles: 0.4, shape: bellRope },
  { rect: { x: -3, z: -8, w: 3, h: 3 }, heightTiles: 2.7, shape: fishingHut },
  { rect: { x: 9, z: -12, w: 3, h: 1 }, heightTiles: 1.5, shape: netRack },
  { rect: { x: -2, z: -10, w: 7, h: 1 }, heightTiles: 1.5, shape: koboldTally },
  { rect: { x: 23, z: 3, w: 1, h: 1 }, heightTiles: 2.5, shape: wayPost },
  { rect: { x: -27, z: -5, w: 3, h: 1 }, heightTiles: 1.7, shape: reedStooks },
];
