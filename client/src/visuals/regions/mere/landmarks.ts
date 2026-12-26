import { SOLID_CELL as C } from "../../overworld/solids/atlas.js";
import { beam, cone, Geo } from "../../overworld/solids/geo.js";
import type { Landmark } from "../../overworld/solids/landmarks.js";

/** The drowned belfry: a square tower whose open top still holds its bell. */
function belfry(): Geo {
  const g = new Geo();
  g.box([-1, 0, -1], [1, 0.5, 1], C.ruin, C.ruinTop);
  g.box([-0.85, 0.5, -0.85], [0.85, 4.6, 0.85], C.ruin, C.ruinTop);
  g.box([-1, 4.6, -1], [1, 4.85, 1], C.ruin, C.ruinTop, false, C.ruinTop);
  for (const [x, z, y] of [[-0.75, -0.75, 6.4], [0.75, -0.75, 6.4], [-0.75, 0.75, 6.4], [0.75, 0.75, 5.7]] as const) {
    g.box([x - 0.2, 4.85, z - 0.2], [x + 0.2, y, z + 0.2], C.ruin, C.ruinTop);
  }
  beam(g, [-0.75, 6.3, 0.0], [0.75, 6.3, 0.0], 0.18, C.woodDark);
  beam(g, [-0.75, 6.3, -0.75], [-0.75, 6.3, 0.75], 0.2, C.woodDark);
  beam(g, [0.75, 6.3, -0.75], [0.75, 6.3, 0], 0.2, C.woodDark);
  cone(g, 0, 0, 10, 0.42, 5.45, 0.2, 6.0, C.bronze);
  cone(g, 0, 0, 10, 0.2, 6.0, 0.05, 6.25, C.bronzeLight);
  return g;
}

export const LONG_MERE_LANDMARKS: readonly Landmark[] = [
  { rect: { x: 2, z: 3, w: 2, h: 2 }, heightTiles: 6.4, shape: belfry },
];
