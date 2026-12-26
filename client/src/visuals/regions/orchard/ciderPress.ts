import { SOLID_CELL as C } from "../../overworld/solids/atlas.js";
import { beam, cone, drum, Geo } from "../../overworld/solids/geo.js";
import type { Landmark } from "../../overworld/solids/landmarks.js";
import { coil } from "./leftParts.js";

/**
 * The great cider press: one oak trunk of a beam, six tiles long, hinged between two posts at its west end and drawn
 * down at its east by a wooden screw as tall as a house door. The last pressing's cheese is still under it, slumped,
 * and the ropes that hauled the beam up hang from the crosshead.
 */
function press(): Geo {
  const g = new Geo();
  // Two stone footings, and a sill between them.
  g.box([-2.95, 0, -0.95], [-1.95, 0.3, 0.95], C.footing, C.cutPlain);
  g.box([1.7, 0, -0.75], [3, 0.24, 0.75], C.footing, C.cutPlain);
  // The hinge posts and their crosshead, braced.
  for (const z of [-0.6, 0.6]) {
    beam(g, [-2.45, 0.2, z], [-2.45, 4.1, z], 0.36, C.wood);
    beam(g, [-1.75, 0.25, z], [-2.4, 1.6, z], 0.2, C.woodDark);
  }
  beam(g, [-2.45, 3.95, -1.05], [-2.45, 3.95, 1.05], 0.42, C.woodDark);
  drum(g, [-2.45, 2.35, 0], [0, 0, 1], 0.14, 0.95, 8, C.ironDark, C.iron);
  // The beam: a whole trunk, squared, thicker at its hinge, with iron bands.
  beam(g, [-3.2, 2.42, 0], [0.2, 2.24, 0], 0.72, C.wood);
  beam(g, [0.1, 2.24, 0], [3.2, 2.06, 0], 0.58, C.wood);
  for (const [x, y, w] of [[-1.7, 2.34, 0.78], [0.15, 2.24, 0.78], [2, 2.13, 0.64]] as const) beam(g, [x - 0.07, y, 0], [x + 0.07, y, 0], w, C.ironDark);
  // The screw through its far end: threads, the capstan's arms and the foot it turns in.
  drum(g, [2.4, 1.9, 0], [0, 1, 0], 0.17, 1.7, 8, C.woodDark, C.woodDark);
  for (let y = 0.95; y < 3.5; y += 0.2) if (Math.abs(y - 2.1) > 0.35) cone(g, 2.4, 0, 8, 0.27, y, 0.17, y + 0.11, C.wood);
  drum(g, [2.4, 0.68, 0], [0, 1, 0], 0.36, 0.2, 8, C.wood, C.woodDark);
  beam(g, [1.45, 0.72, -0.35], [3.3, 0.72, 0.35], 0.13, C.woodDark);
  // The bed, its spout, and the cheese: layers of pomace in sacking between boards, leaning where it slumped.
  g.box([-1.3, 0, -1], [1.2, 0.42, 1], C.cutBlocks, C.cutPlain);
  for (const [z0, z1] of [[-1, -0.86], [0.86, 1]] as const) g.box([-1.3, 0.42, z0], [1.2, 0.56, z1], C.cutPlain, C.cutPlain);
  beam(g, [-0.3, 0.4, -1.3], [-0.3, 0.44, -0.9], 0.2, C.wood);
  let y = 0.45;
  for (const [r, lean] of [[0.8, 0], [0.77, 0.03], [0.78, 0.07], [0.74, 0.12]] as const) {
    g.box([-0.95 + lean, y, -0.84], [0.8 + lean, y + 0.07, 0.84], C.woodDark, C.woodDark);
    g.box([-0.08 - r + lean, y + 0.07, -r], [-0.08 + r + lean, y + 0.3, r], C.sacking, C.sacking);
    y += 0.3;
  }
  g.box([-0.75, y, -0.7], [0.75, y + 0.14, 0.7], C.woodDark, C.wood);
  // The hauling ropes: two from the crosshead, one slack to the beam, one down to its coil.
  beam(g, [-2.2, 3.85, -0.35], [0.1, 2.62, -0.2], 0.07, C.rope, false);
  beam(g, [-2.2, 3.85, 0.35], [-1.55, 0.35, 0.8], 0.07, C.rope, false);
  coil(g, -1.55, 0.3, -0.6, 0.24);
  coil(g, 2, 0.24, -0.5, 0.2);
  for (const x of [-0.5, -0.38]) drum(g, [x + 0.45, 2.23, 0], [1, 0, 0], 0.53, 0.045, 8, C.rope, C.rope);
  return g;
}

export const CIDER_PRESS: Landmark = { rect: { x: -3, z: 2, w: 6, h: 2 }, heightTiles: 4.2, shape: press };
