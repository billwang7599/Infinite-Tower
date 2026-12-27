import type { Theme } from "./layout.js";
import { TILE_M, type FightPlace } from "./place.js";

/** Where a fight is held: a ring of the overworld's own land (`place`). `theme`: that land's, for its light and sounds. */
export interface ArenaDef {
  radius: number;
  theme: Theme;
  place: FightPlace;
}

/** Solid things stand at least this far past the ring (m), so none hangs over the fight or into the camera. */
const PAST_RING_M = 1.5;
/** Tiles round a fight's middle that nothing solid stands in. */
export const clearTiles = (radiusM: number): number => (radiusM + PAST_RING_M) / TILE_M;
