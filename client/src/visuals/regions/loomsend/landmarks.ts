import { SOLID_CELL as C } from "../../overworld/solids/atlas.js";
import { Geo } from "../../overworld/solids/geo.js";
import type { Landmark } from "../../overworld/solids/landmarks.js";

const STEPS = 20, RISE = 0.4, DEEP = 8, HALF = 1.6;

/** The Cold Stair: a flight between two low walls that climbs south and stops in the air. */
function stair(): Geo {
  const g = new Geo(), tread = DEEP / STEPS;
  for (let i = 0; i < STEPS; i++) {
    const back = DEEP / 2 - i * tread, y = (i + 1) * RISE;
    g.box([-HALF, y - RISE, back - tread], [HALF, y, back], C.cutPlain, C.cutPlain);
    for (const x of [-1, 1] as const) {
      const lo = Math.min(x * HALF, x * 2), hi = Math.max(x * HALF, x * 2);
      // The walls run to the ground until the last few steps, which hang.
      g.box([lo, i < STEPS - 5 ? 0 : y - 1.2, back - tread], [hi, y + 0.35, back], C.cutBlocks, C.cutPlain, false, C.cutPlain);
    }
  }
  return g;
}

export const LOOMSEND_LANDMARKS: readonly Landmark[] = [
  { rect: { x: -2, z: -20, w: 4, h: 8 }, heightTiles: STEPS * RISE, shape: stair },
];
