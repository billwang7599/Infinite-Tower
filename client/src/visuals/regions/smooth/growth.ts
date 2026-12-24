import type { GrowthLook } from "../../overworld/plants/lawn.js";
import type { StandKind } from "../../overworld/plants/kinds.js";
import { TALL_GRASS_TILES } from "../blades.js";

/** A lawn: ankle high, covering its tile, and hiding nobody. */
export const lawn = (density = 1, heightTiles = 0.27): GrowthLook => ({ kind: "lawn", heightTiles, density });

/** Tall grass, where monsters hide: over a walker's knees, thick, in colours no lawn has. */
export const stand = (kind: StandKind, density = 1): GrowthLook => ({ kind, heightTiles: TALL_GRASS_TILES, density });
