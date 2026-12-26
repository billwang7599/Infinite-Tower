import { SOLID_CELL as C } from "../../overworld/solids/atlas.js";
import { Geo } from "../../overworld/solids/geo.js";

/** Tiles. `built`: the steps with stone under them; the rest hang, and the last few have come apart from each other. */
export const COLD_STAIR = { steps: 20, rise: 0.4, deep: 8, half: 1.6, built: 11, apart: 14, slab: 0.17 } as const;

/** The Cold Stair: a grand flight climbing south. Its walls stop, then the stone under it, then the last treads hang one
 * by one with the sky between them, and there is nothing after the last. */
export function coldStair(): Geo {
  const { steps, rise, deep, half, built, apart, slab } = COLD_STAIR, g = new Geo(), tread = deep / steps;
  const wall = (x: -1 | 1, back: number, y0: number, y1: number) =>
    g.box([Math.min(x * half, x * 2), y0, back - tread], [Math.max(x * half, x * 2), y1, back], C.cutBlocks, C.cutPlain, false, C.cutPlain);
  for (let i = 0; i < steps; i++) {
    const back = deep / 2 - i * tread, y = (i + 1) * rise;
    if (i < built) {
      g.box([-half, 0, back - tread], [half, y, back], C.cutBlocks, C.cutPlain);
      // Its east wall was carried up three steps further than its west.
      wall(1, back, 0, y + 0.35);
      if (i < built - 3) wall(-1, back, 0, y + 0.35);
    } else {
      const thick = i < apart ? rise + 0.22 : slab, gap = i < apart ? 0 : 0.05;
      g.box([-half, y - thick, back - tread + gap], [half, y, back - gap], C.cutPlain, C.cutPlain, false, C.footing);
    }
  }
  for (const [x, at] of [[1, built], [-1, built - 3]] as const) {
    const z = deep / 2 - at * tread + 0.2, y = at * rise;
    g.box([x * 1.8 - 0.28, 0, z - 0.28], [x * 1.8 + 0.28, y + 0.75, z + 0.28], C.cutBlocks, C.cutPlain);
  }
  return g;
}
