import { SOLID_CELL as C } from "../../overworld/solids/atlas.js";
import { beam, drum, Geo } from "../../overworld/solids/geo.js";
import type { Landmark } from "../../overworld/solids/landmarks.js";

/** The great cider press, left standing when the press house lost its roof. */
function press(): Geo {
  const g = new Geo();
  for (const x of [-0.85, 0.85]) beam(g, [x, 0, 0], [x, 3.4, 0], 0.32, C.wood);
  beam(g, [-1.15, 3.2, 0], [1.15, 3.2, 0], 0.42, C.woodDark);
  beam(g, [-0.85, 1.75, 0], [0.85, 1.75, 0], 0.3, C.woodDark);
  drum(g, [0, 2.4, 0], [0, 1, 0], 0.13, 0.75, 8, C.wood, C.wood);
  drum(g, [0, 0.55, 0], [0, 1, 0], 0.72, 0.4, 14, C.planks, C.woodDark);
  g.box([-1, 0, -0.8], [1, 0.18, 0.8], C.cutBlocks, C.cutPlain);
  return g;
}

export const FALLOW_ORCHARD_LANDMARKS: readonly Landmark[] = [
  { rect: { x: -1, z: 3, w: 2, h: 2 }, heightTiles: 3.4, shape: press },
];
