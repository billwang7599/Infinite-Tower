import { SOLID_CELL as C } from "../../overworld/solids/atlas.js";
import { bake, beam, Geo } from "../../overworld/solids/geo.js";
import type { Landmark } from "../../overworld/solids/landmarks.js";
import { ruinedWall, type Opening, type Skyline } from "./ruinedWall.js";

/** Stones fallen at a wall's foot, near `spots` (x, z, size). */
function fallen(g: Geo, spots: readonly (readonly [number, number, number])[], rand: () => number): void {
  for (const [x, z, s] of spots) {
    const stone = new Geo();
    stone.box([-s, 0, -s * 0.65], [s, s * 1.1, s * 0.65], C.ruin, C.ruinTop);
    bake(g, stone, { x, y: 0, z, yaw: rand() * Math.PI, scale: 1 });
  }
}

/** Where the north gable's ridge was, in its landmark's own x: the house's middle, the wall reaching further west. */
const RIDGE_X = 1.5;
/**
 * The north gable, the tall one: its west slope whole up to the ridge with the end rafters still on it, its east slope
 * broken off in steps down to the doorway. A loft door and two windows look through to the sky.
 */
function northGable(rand: () => number): Geo {
  const top: Skyline = [
    [-4.5, 3.3], [RIDGE_X - 0.4, 7.3], [RIDGE_X + 0.25, 7.3], [RIDGE_X + 0.25, 6.55], [RIDGE_X + 0.9, 6.3], [RIDGE_X + 0.9, 5.2],
    [RIDGE_X + 1.6, 5.05], [RIDGE_X + 1.6, 3.9], [RIDGE_X + 2.3, 3.75], [RIDGE_X + 2.3, 2.7], [4.5, 2.5],
  ];
  const holes: Opening[] = [
    { x0: RIDGE_X - 0.65, x1: RIDGE_X + 0.65, y0: 3.7, y1: 5.4 }, { x0: -3.3, x1: -2.3, y0: 1.2, y1: 2.5 }, { x0: -0.6, x1: 0.4, y0: 1.2, y1: 2.5 },
  ];
  const g = ruinedWall(top, holes);
  // The rafters along its whole slope, the ridge's stub, and the wall plate's end.
  for (const z of [-0.42, 0.42]) beam(g, [-4.75, 3.15, z], [RIDGE_X + 0.05, 7.45, z], 0.24, C.woodDark);
  beam(g, [RIDGE_X - 0.1, 7.25, -0.85], [RIDGE_X - 0.1, 7.25, 0.85], 0.34, C.wood);
  for (const [x, y] of [[-3.1, 4.1], [-1.5, 5.25]] as const) beam(g, [x, y, -0.88], [x, y, 0.6], 0.24, C.wood);
  // Lintels, a sill, and the loft's hoist beam, its rope hanging loose.
  for (const h of holes) beam(g, [h.x0 - 0.22, h.y1 + 0.1, -0.24], [h.x1 + 0.22, h.y1 + 0.1, -0.24], 0.26, C.woodDark);
  beam(g, [RIDGE_X, 5.75, 0.2], [RIDGE_X, 5.75, -0.88], 0.2, C.wood);
  beam(g, [RIDGE_X, 5.7, -0.8], [RIDGE_X + 0.05, 2.9, -0.8], 0.06, C.rope, false);
  fallen(g, [[3.9, -0.6, 0.24], [3.1, -0.62, 0.17], [-3.9, 0.62, 0.2]], rand);
  return g;
}

/** The south gable's two stumps, low, so the press shows over them: each a broken slope down to the doorway. */
function southWest(rand: () => number): Geo {
  const g = ruinedWall([[-2.5, 3], [-1.9, 3.35], [-1.9, 2.5], [-1.2, 2.3], [-1.2, 1.5], [0, 1.35], [0, 0.95], [1.4, 0.9], [1.4, 1.5], [2.5, 1.5]], []);
  fallen(g, [[0.6, -0.65, 0.2], [-0.4, -0.68, 0.15]], rand);
  return g;
}
function southEast(rand: () => number): Geo {
  const g = ruinedWall([[-2, 1.7], [-1.1, 1.7], [-1.1, 1.1], [0.3, 1], [0.3, 0.7], [1.2, 0.7], [1.2, 1.5], [2, 1.7]], []);
  fallen(g, [[0.7, -0.62, 0.22], [-0.1, 0.66, 0.16]], rand);
  return g;
}

/** A side wall, running north to south: `top` reads from its south end. */
const alongside = (top: Skyline, holes: readonly Opening[] = []) => (): Geo => {
  const g = new Geo();
  bake(g, ruinedWall(top, holes), { x: 0, y: 0, z: 0, yaw: -Math.PI / 2, scale: 1 });
  return g;
};

/** The house's walls, the doorways left open between them: north at (3, 6), south at (-1, -1), west at (-6, 1). */
export const PRESS_HOUSE: readonly Landmark[] = [
  { rect: { x: -6, z: 6, w: 9, h: 1 }, heightTiles: 7.3, shape: northGable },
  { rect: { x: -6, z: -1, w: 5, h: 1 }, heightTiles: 3.4, shape: southWest },
  { rect: { x: 1, z: -1, w: 4, h: 1 }, heightTiles: 1.8, shape: southEast },
  {
    rect: { x: 5, z: -1, w: 1, h: 8 }, heightTiles: 3.4, shape: alongside(
      [[-4, 1.7], [-3, 1.9], [-3, 1.4], [-1.4, 1.3], [-1.4, 2.1], [0.4, 2.3], [0.4, 2.8], [2.6, 2.8], [2.6, 3.2], [4, 3.3]],
      [{ x0: 0.9, x1: 1.9, y0: 1.1, y1: 2.3 }],
    ),
  },
  { rect: { x: -6, z: 4, w: 1, h: 2 }, heightTiles: 3.4, shape: alongside([[-1, 1.8], [-0.4, 2], [-0.4, 2.7], [0.4, 2.8], [0.4, 3.3], [1, 3.3]]) },
  { rect: { x: -6, z: 0, w: 1, h: 1 }, heightTiles: 3, shape: alongside([[-0.5, 3], [0.1, 2.9], [0.1, 1.9], [0.5, 1.8]]) },
];
