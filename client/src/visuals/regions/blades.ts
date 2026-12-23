import type { GroundPalette } from "./ground.js";

/**
 * Grass drawn as standing blades on a tile (overworld/blades.ts). Short grass stays below a walker's ankles, so it
 * never hides anyone; tall grass (where monsters hide) is a different thing to look at: knee-high and more, thicker,
 * darker and cooler, with pale seed heads, so the two are never mistaken for each other.
 */
export interface BladeLook {
  /** Colour at the blade's foot, its tip, and the tip's colour in the darker patches. */
  root: string;
  tip: string;
  patch: string;
  /** Tallest blade, tiles. */
  heightTiles: number;
  /** Share of the tier's tufts a tile gets: 1 is a lawn. */
  density: number;
  tall: boolean;
  /** Drawn as smooth tapered blades (the smooth look), not one ground pixel wide. */
  soft?: boolean;
}

/** Ankle height, under a walker's knees: grass that hides nobody. */
export const SHORT_GRASS_TILES = 0.24;
/** Tall grass: over a walker's knees, up to the hip. */
export const TALL_GRASS_TILES = 0.78;

export function shortBlades(p: GroundPalette, density = 1): BladeLook {
  return { root: p.grass.base, tip: p.grass.tip, patch: p.grass.light, heightTiles: SHORT_GRASS_TILES, density, tall: false };
}

export function tallBlades(p: GroundPalette, density = 1): BladeLook {
  return { root: p.tall.dark, tip: p.tall.light, patch: p.tall.tip, heightTiles: TALL_GRASS_TILES, density, tall: true };
}
