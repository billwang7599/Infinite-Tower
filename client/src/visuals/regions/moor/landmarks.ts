import type { Landmark } from "../../overworld/solids/landmarks.js";
import { Geo } from "../../overworld/solids/geo.js";
import { cairn, crag, cupStone, hut, peat, remembered, sledge, waymark } from "./finds.js";
import { dyke, standing } from "./stones.js";

/** The ring's stones: where each stands, how high and how wide, turned to face the cairn. No two are a pair. */
const RING = [
  [4, 4, 2.9, 0.56], [4, 7, 2.2, 0.62], [1, 9, 3.3, 0.55], [-2, 9, 2.5, 0.66], [-6, 8, 3.5, 0.54], [-7, 5, 2.4, 0.6],
  [-7, 2, 3.1, 0.52], [-5, 0, 2, 0.6], [3, 1, 2.6, 0.64],
] as const;
const CAIRN = { x: -0.5, z: 4.5 };

const ring = RING.map(([x, z, high, wide]): Landmark => ({
  rect: { x, z, w: 1, h: 1 }, heightTiles: Math.ceil(high * 1.3), far: true,
  shape: (rand) => {
    const g = new Geo();
    standing(g, rand, 0, 0, high, wide, Math.atan2(x + 0.5 - CAIRN.x, z + 0.5 - CAIRN.z));
    return g;
  },
}));

/** From the Quarry's cut to the pad, on to the ring, and east. */
const WAYMARKS = [[-27, -2], [-20, -3], [-15, -1], [-10, -3], [-9, 2], [10, -4], [13, 2], [20, -5]] as const;

const wall = (x: number, z: number, w: number, h: number, fallen?: number): Landmark =>
  ({ rect: { x, z, w, h }, heightTiles: 1, shape: (rand) => dyke(Math.max(w, h), w >= h, rand, fallen) });

/** Along the west and on past the land's north edge, either side of the way down to the Quarry, whose cut face would
 * stand there bare. Each a hair short of the next, so every spot is one landmark's. */
const CRAG = [[-18, 7], [-11, 7], [-2, 7], [5, 7], [12, 7], [19, 7], [26, 7]] as const;

export const CAIRN_MOOR_LANDMARKS: readonly Landmark[] = [
  { rect: { x: -2, z: 3, w: 3, h: 3 }, heightTiles: 4, shape: cairn, far: true },
  ...ring,
  ...CRAG.map(([z, h]): Landmark => ({ rect: { x: -32, z, w: 2, h: h - 0.01 }, heightTiles: 6, shape: crag(h), far: true })),
  ...WAYMARKS.map(([x, z]): Landmark => ({ rect: { x, z, w: 1, h: 1 }, heightTiles: 2, shape: waymark })),
  { rect: { x: 2, z: -4, w: 3, h: 1 }, heightTiles: 1, shape: cupStone },
  { rect: { x: -15, z: -7, w: 2, h: 1 }, heightTiles: 1, shape: sledge },
  { rect: { x: 24, z: -5, w: 2, h: 1 }, heightTiles: 1, shape: peat },
  // One that stands apart from the ring, across the tarn, as if it was looking back at it.
  { rect: { x: 23, z: 11, w: 1, h: 1 }, heightTiles: 4, shape: (rand) => { const g = new Geo(); standing(g, rand, 0, 0, 2.9, 0.58, 0.4); return g; } },
  { rect: { x: 24, z: 4, w: 3, h: 2 }, heightTiles: 2, shape: hut },
  { rect: { x: -13, z: 13, w: 11, h: 1 }, heightTiles: 1, shape: remembered(11) },
  // The march dyke along the north and east, and past it nothing but moor.
  wall(-29, 16, 19, 1), wall(-9, 16, 18, 1), wall(10, 16, 18, 1), wall(28, 2, 1, 15), wall(28, -14, 1, 15),
  // The shepherd's fold, its way in on the north.
  wall(3, -13, 8, 1, 0.4), wall(3, -8, 3, 1, 0), wall(8, -8, 3, 1, 0.5), wall(3, -12, 1, 3, 0), wall(10, -12, 1, 3, 0.3),
];
