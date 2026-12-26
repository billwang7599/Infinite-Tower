import { SOLID_CELL as C } from "./atlas.js";
import { drum, Geo } from "./geo.js";
import { limb, loft, ringAt } from "./loft.js";

/**
 * A training dummy: a stout sacking body and a tied sack for a head on an oak post, arms of straw on a crossbar, and
 * a painted round target on its chest and another on its back, each leaning back toward the sky: the game looks down
 * from any side, and an upright one showed it only its rim. In tiles, standing on the origin and facing -z.
 */
export const DUMMY = { widthTiles: 1.1, heightTiles: 1.62 } as const;

/** The target: its middle's height, how far out from the post it hangs, its radius, and how far back it leans. */
export const TARGET = { y: 0.92, out: 0.285, r: 0.225, leanRad: 0.55 } as const;

const SIDES = 14;

/** Each outline is [height, radius]: the body bulges between the ropes that bind it, the head is a tied sack. */
const BODY: readonly [number, number][] = [
  [0.5, 0], [0.5, 0.18], [0.56, 0.265], [0.63, 0.295], [0.71, 0.27], [0.82, 0.31], [0.96, 0.29], [1.07, 0.19], [1.14, 0.09],
];
const HEAD: readonly [number, number][] = [
  [1.12, 0.09], [1.16, 0.075], [1.22, 0.155], [1.32, 0.2], [1.43, 0.185], [1.52, 0.11], [1.55, 0.045], [1.62, 0.075], [1.62, 0],
];

export function dummyShape(): Geo {
  const g = new Geo();
  const sack = (outline: typeof BODY, deep: number) =>
    loft(g, outline.map(([y, r]) => ringAt(0, y, 0, SIDES, () => [r, r * deep])), C.sacking);
  // Its foot is wedged in the ground between two short struts.
  limb(g, [0, -0.02, 0], [0, 0.56, 0], () => 0.065, C.wood, 8, 1);
  for (const side of [-1, 1]) limb(g, [side * 0.2, 0.02, 0.02], [side * 0.03, 0.3, 0.02], () => 0.035, C.woodDark, 6, 1);

  sack(BODY, 0.85);
  sack(HEAD, 0.95);
  // Ropes round its waist and neck.
  for (const [y, r, deep] of [[0.7, 0.275, 0.85], [1.14, 0.095, 0.95]] as const) {
    loft(g, [[y - 0.022, r], [y - 0.012, r + 0.018], [y + 0.012, r + 0.018], [y + 0.022, r]].map(([h, w]) =>
      ringAt(0, h!, 0, SIDES, () => [w!, w! * deep])), C.rope);
  }

  // The crossbar, wrapped in straw that flares past its bindings.
  limb(g, [-0.5, 1.0, 0], [0.5, 1.0, 0], () => 0.045, C.woodDark, 6, 1);
  for (const side of [-1, 1]) {
    limb(g, [side * 0.18, 1.0, 0], [side * 0.36, 1.0, 0], () => 0.095, C.sacking, 8, 1);
    limb(g, [side * 0.36, 1.0, 0], [side * 0.44, 0.995, 0], (f) => 0.06 + f * 0.055, C.rope, 8, 1);
  }

  for (const side of [-1, 1]) {
    drum(g, [0, TARGET.y, side * TARGET.out], [0, Math.sin(TARGET.leanRad), side * Math.cos(TARGET.leanRad)], TARGET.r, 0.022, 20, C.woodDark, C.target);
  }
  return g;
}
