import { FLOWER_COLOURS, MUSHROOM_COLOURS } from "./paint/smallArt.js";
import { hash2 } from "./paint/noise.js";
import type { Prop, PropKind } from "./scenery.js";
import { SMOOTH_ON } from "./smooth.js";

/** Kinds drawn more than one way in the smooth look, and how many ways: flowers and mushrooms, a colour a clump. */
export const PROP_VARIANTS: Partial<Record<PropKind, number>> = {
  flowers: FLOWER_COLOURS.length, mushrooms: MUSHROOM_COLOURS.length,
};

/** Neighbouring clumps mostly share a colour, so a meadow has drifts of one flower and a few strays. */
const DRIFT_TILES = 3, STRAY = 0.25;

/** Which of its kind's pictures a prop shows: by where it stands, so a chunk built again draws the same. */
export function propVariant(p: Prop, smooth = SMOOTH_ON): number {
  const ways = smooth ? PROP_VARIANTS[p.kind] ?? 1 : 1;
  if (ways <= 1) return 0;
  const own = hash2(Math.floor(p.x * 4), Math.floor(p.z * 4), 97) < STRAY;
  const pick = own ? hash2(Math.floor(p.x * 4), Math.floor(p.z * 4), 98)
    : hash2(Math.floor(p.x / DRIFT_TILES), Math.floor(p.z / DRIFT_TILES), 99);
  return Math.min(ways - 1, Math.floor(pick * ways));
}
