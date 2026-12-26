import { SOLID_CELL as C } from "../../overworld/solids/atlas.js";
import { bake, Geo } from "../../overworld/solids/geo.js";
import { slab } from "../mere/built/kit.js";

/** A gate to nowhere: two piers, the arch between them broken at its crown, and the stones it dropped heaped in the way. */
export function brokenArch(rand: () => number): Geo {
  const g = new Geo(), z = 0.32, wall = (outline: readonly (readonly [number, number])[]) => slab(g, outline, -z, z, C.ruin, C.ruinTop);
  for (const x of [-1.15, 1.15]) g.box([x - 0.42, 0, -0.42], [x + 0.42, 0.3, 0.42], C.footing, C.cutPlain);
  wall([[-1.5, 0.3], [-0.8, 0.3], [-0.8, 1.75], [-1.5, 1.75]]);
  wall([[0.8, 0.3], [1.5, 0.3], [1.5, 1.75], [0.8, 1.75]]);
  // What's left of the span: most of it from the west, a stub from the east.
  wall([[-1.5, 1.75], [-0.8, 1.75], [-0.5, 2.25], [-0.62, 2.95], [-1.5, 2.6]]);
  wall([[-0.5, 2.25], [-0.08, 2.5], [0.02, 2.98], [-0.62, 2.95]]);
  wall([[0.8, 1.75], [1.5, 1.75], [1.5, 2.3], [1.05, 2.5], [0.62, 2.12]]);
  for (const [x, y, back, s] of [[-0.35, 0, -0.1, 0.27], [0.3, 0, 0.12, 0.3], [0, 0, -0.5, 0.2], [0.02, 0.44, 0.02, 0.24], [0.55, 0, -0.45, 0.17], [-0.62, 0, -0.52, 0.16]] as const) {
    const stone = new Geo();
    stone.box([-s * 1.25, 0, -s * 0.8], [s * 1.25, s * 1.5, s * 0.8], C.ruin, C.ruinTop);
    bake(g, stone, { x, y, z: back, yaw: rand() * 1.6 - 0.8, scale: 1 });
  }
  return g;
}
