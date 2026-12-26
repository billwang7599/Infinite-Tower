import { SOLID_CELL as C } from "../../overworld/solids/atlas.js";
import { Geo } from "../../overworld/solids/geo.js";
import type { Landmark } from "../../overworld/solids/landmarks.js";

/** The cairn: rings of piled stone, each set back from the last, with one tall stone on top. */
function cairn(): Geo {
  const g = new Geo();
  let y = 0;
  for (const [r, h] of [[1.45, 0.7], [1.15, 0.6], [0.85, 0.55], [0.55, 0.45]] as const) {
    g.ring(0, 0, 11, r, y, r - 0.1, y + h, C.ruin);
    g.disc(0, 0, 11, r - 0.1, y + h, C.ruinTop);
    y += h;
  }
  g.box([-0.24, y, -0.16], [0.24, y + 1.7, 0.16], C.ruin, C.ruinTop);
  return g;
}

export const CAIRN_MOOR_LANDMARKS: readonly Landmark[] = [
  { rect: { x: -2, z: 3, w: 3, h: 3 }, heightTiles: 4, shape: cairn },
];
