import type { Theme, TileKind } from "@infinite-tower/shared";
import { MISTWOOD_GROUNDS, MISTWOOD_SOFT } from "../mistwood/smooth.js";
import { QUARRY_GROUNDS, QUARRY_SOFT } from "../quarry/smooth.js";
import { LOOMSEND_GROUNDS, LOOMSEND_SOFT } from "../loomsend/smooth.js";
import { MERE_GROUNDS, MERE_SOFT } from "../mere/smooth.js";
import { MOOR_GROUNDS, MOOR_SOFT } from "../moor/smooth.js";
import { ORCHARD_GROUNDS, ORCHARD_SOFT } from "../orchard/smooth.js";
import { SMOOTH_GROUNDS, SOFT_GROUNDS, type SmoothGround } from "./grounds.js";

/** Each place's smooth grounds: the town and the Grass Field share one set, the wild places paint their own. */
export const SMOOTH_GROUND_SETS: Record<Theme, Record<TileKind, SmoothGround>> = {
  kingdom: SMOOTH_GROUNDS,
  "grass-field": SMOOTH_GROUNDS,
  mistwood: MISTWOOD_GROUNDS,
  quarry: QUARRY_GROUNDS,
  orchard: ORCHARD_GROUNDS,
  mere: MERE_GROUNDS,
  moor: MOOR_GROUNDS,
  loomsend: LOOMSEND_GROUNDS,
};

/** Every place's grounds whose edge wanders and frays into the next. */
export const SOFT_EVERYWHERE: ReadonlySet<SmoothGround> = new Set([
  ...SOFT_GROUNDS, ...MISTWOOD_SOFT, ...QUARRY_SOFT, ...ORCHARD_SOFT, ...MERE_SOFT, ...MOOR_SOFT, ...LOOMSEND_SOFT,
]);
