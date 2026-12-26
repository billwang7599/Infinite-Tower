import type { Landmark } from "../../overworld/solids/landmarks.js";
import { arrowTrunk, bareLoom, emptyPlinth, halfTree, peggedLine, sameBoulders, seat, shutHouse } from "./finds.js";
import { FULL_DRUMS, pillar, pillarHeight, waitingDrums } from "./padWorks.js";
import { PALE_TREE, paleRanks, paleTree } from "./paleTree.js";
import { COLD_STAIR, coldStair } from "./stair.js";

/** Round the unfinished pad as the sun goes, from its north-west: whole, then less and less, to a base with nothing on
 * it. The eighth was never begun. */
const PILLARS = [
  { x: -4, z: 4, drums: FULL_DRUMS, capped: true }, { x: 3, z: 4, drums: FULL_DRUMS, capped: true }, { x: 7, z: 2, drums: FULL_DRUMS, capped: false },
  { x: 7, z: -3, drums: 3, capped: false }, { x: 3, z: -6, drums: 1, capped: false }, { x: -4, z: -6, drums: 0, capped: false },
] as const;

/** Where the trees stand in the open: columns five apart, each by how far north its trees are. */
const COLUMNS: Readonly<Record<string, readonly number[]>> = {
  "-18": [15, 12, 6, 3, 0, -3, -6],
  "-13": [15, 12, 6, 3, 0, -3, -6, -9],
  "-8": [15, 12],
  "-3": [15, 12, 6, -12],
  "2": [15, 12, 6, -12],
  "7": [12, 6],
  "12": [15, 12, 6, 3, -9],
};
/** The woods round the land, a stretch at a time, each a hair short of the next so every spot is one landmark's. */
const WOODS = [
  { x: -25, z: 17, w: 14, h: 3 },
  { x: -11, z: 17, w: 14, h: 3 },
  { x: 3, z: 17, w: 14, h: 3 },
  { x: 19, z: 17, w: 7, h: 3 },
  { x: -25, z: 7, w: 3, h: 10 },
  { x: -25, z: -3, w: 3, h: 10 },
  { x: -25, z: -16, w: 3, h: 11 },
  { x: 22, z: 6, w: 3, h: 11 },
  { x: 22, z: -5, w: 3, h: 11 },
  { x: 22, z: -16, w: 3, h: 11 },
  { x: -25, z: -19, w: 8, h: 3 },
  { x: 17, z: -19, w: 8, h: 3 },
] as const;

export const LOOMSEND_LANDMARKS: readonly Landmark[] = [
  { rect: { x: -2, z: -20, w: 4, h: 8 }, heightTiles: COLD_STAIR.steps * COLD_STAIR.rise, shape: coldStair },
  ...PILLARS.map(({ x, z, drums, capped }): Landmark => (
    { rect: { x, z, w: 1, h: 1 }, heightTiles: pillarHeight(drums, capped), shape: () => pillar(drums, capped) })),
  { rect: { x: 9, z: -4, w: 2, h: 2 }, heightTiles: 0.8, shape: waitingDrums },
  { rect: { x: -1, z: 15, w: 2, h: 2 }, heightTiles: 1.42, shape: emptyPlinth },
  { rect: { x: 4, z: 13, w: 3, h: 2 }, heightTiles: 2.72, shape: sameBoulders },
  { rect: { x: 15, z: 13, w: 1, h: 1 }, heightTiles: 2.75, shape: arrowTrunk },
  { rect: { x: -8, z: 6, w: 1, h: 1 }, heightTiles: 3.6, shape: halfTree },
  { rect: { x: 17, z: -11, w: 5, h: 4 }, heightTiles: 4.3, shape: shutHouse },
  { rect: { x: -20, z: -2, w: 3, h: 1 }, heightTiles: 3.4, shape: bareLoom },
  { rect: { x: -22, z: -14, w: 5, h: 1 }, heightTiles: 0.7, shape: peggedLine },
  { rect: { x: 20, z: 2, w: 2, h: 1 }, heightTiles: 0.6, shape: seat },
  ...Object.entries(COLUMNS).flatMap(([x, all]) => all.map((z): Landmark => ({ rect: { x: Number(x), z, w: 1, h: 1 }, heightTiles: PALE_TREE.height, shape: paleTree }))),
  ...WOODS.map(({ x, z, w, h }): Landmark => ({ rect: { x, z, w: w - 0.1, h: h - 0.1 }, heightTiles: PALE_TREE.height, shape: () => paleRanks(w, h) })),
];
