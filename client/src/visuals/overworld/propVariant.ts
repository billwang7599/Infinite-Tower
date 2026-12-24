import { FLOWER_COLOURS, MUSHROOM_COLOURS } from "./paint/smallArt.js";
import { hash2 } from "./paint/noise.js";
import { CHIP_PICTURES } from "./paint/smallLands.js";
import type { Prop, PropKind } from "./scenery.js";
import { SMOOTH_ON } from "./smooth.js";

/** Kinds drawn more than one way in the smooth look, and how many ways: flowers and mushrooms, a colour a clump; the
 * quarry's chips, from a lone flake to a small heap. */
export const PROP_VARIANTS: Partial<Record<PropKind, number>> = {
  flowers: FLOWER_COLOURS.length, mushrooms: MUSHROOM_COLOURS.length, chips: CHIP_PICTURES,
};

const LOW = new Set<PropKind>(["tuft", "flowers", "tallGrass", "reeds", "mushrooms", "chips", "scrub"]);

/** Small things that lie or grow on the ground: in the smooth look they take the ground's own light, where people and
 * tall pictures are kept brighter to read (by night that lit chips and straw as if by day). */
export const isLow = (kind: PropKind, smooth = SMOOTH_ON): boolean => smooth && LOW.has(kind);

/** Neighbouring clumps mostly share a colour, so a meadow has drifts of one flower and a few strays. */
const DRIFT_TILES = 3, STRAY = 0.25;
const DRIFTS = new Set<PropKind>(["flowers", "mushrooms"]);

/** Which of its kind's pictures a prop shows: by where it stands, so a chunk built again draws the same. */
export function propVariant(p: Prop, smooth = SMOOTH_ON): number {
  const ways = smooth ? PROP_VARIANTS[p.kind] ?? 1 : 1;
  if (ways <= 1) return 0;
  const own = !DRIFTS.has(p.kind) || hash2(Math.floor(p.x * 4), Math.floor(p.z * 4), 97) < STRAY;
  const pick = own ? hash2(Math.floor(p.x * 4), Math.floor(p.z * 4), 98)
    : hash2(Math.floor(p.x / DRIFT_TILES), Math.floor(p.z / DRIFT_TILES), 99);
  return Math.min(ways - 1, Math.floor(pick * ways));
}
