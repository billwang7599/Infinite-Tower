import { SOLID_CELL as C } from "./atlas.js";
import { drum, Geo } from "./geo.js";
import { limb, loft, ringAt } from "./loft.js";

/**
 * A training dummy: a stuffed sacking body and a tied sack for a head on an oak post, arms of straw on a crossbar, and
 * a painted round target hung on its chest. In tiles, standing on the origin and facing -z.
 */
export const DUMMY = { widthTiles: 1.1, heightTiles: 1.62 } as const;

const SIDES = 14;

/** Each outline is [height, radius]: the body bulges between the ropes that bind it, the head is a tied sack. */
const BODY: readonly [number, number][] = [
  [0.5, 0], [0.5, 0.15], [0.58, 0.21], [0.68, 0.235], [0.76, 0.215], [0.86, 0.26], [0.98, 0.25], [1.08, 0.17], [1.14, 0.08],
];
const HEAD: readonly [number, number][] = [
  [1.12, 0.09], [1.16, 0.075], [1.22, 0.14], [1.32, 0.18], [1.43, 0.17], [1.52, 0.1], [1.55, 0.045], [1.62, 0.075], [1.62, 0],
];

export function dummyShape(): Geo {
  const g = new Geo();
  const sack = (outline: typeof BODY, deep: number) =>
    loft(g, outline.map(([y, r]) => ringAt(0, y, 0, SIDES, () => [r, r * deep])), C.sacking);
  // Its foot is wedged in the ground between two short struts.
  limb(g, [0, -0.02, 0], [0, 0.56, 0], () => 0.055, C.wood, 8, 1);
  for (const side of [-1, 1]) limb(g, [side * 0.2, 0.02, 0.02], [side * 0.03, 0.3, 0.02], () => 0.035, C.woodDark, 6, 1);

  sack(BODY, 0.85);
  sack(HEAD, 0.95);
  // Ropes round its waist and neck.
  for (const [y, r, deep] of [[0.76, 0.225, 0.85], [1.14, 0.095, 0.95]] as const) {
    loft(g, [[y - 0.022, r], [y - 0.012, r + 0.018], [y + 0.012, r + 0.018], [y + 0.022, r]].map(([h, w]) =>
      ringAt(0, h!, 0, SIDES, () => [w!, w! * deep])), C.rope);
  }

  // The crossbar, wrapped in straw that flares past its bindings.
  limb(g, [-0.5, 1.0, 0], [0.5, 1.0, 0], () => 0.035, C.woodDark, 6, 1);
  for (const side of [-1, 1]) {
    limb(g, [side * 0.18, 1.0, 0], [side * 0.36, 1.0, 0], () => 0.075, C.sacking, 8, 1);
    limb(g, [side * 0.36, 1.0, 0], [side * 0.44, 0.995, 0], (f) => 0.05 + f * 0.045, C.rope, 8, 1);
  }

  drum(g, [0, 0.94, -0.215], [0, 0, -1], 0.17, 0.022, 16, C.woodDark, C.target);
  return g;
}
