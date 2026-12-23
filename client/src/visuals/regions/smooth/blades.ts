import { SHORT_GRASS_TILES, TALL_GRASS_TILES, type BladeLook } from "../blades.js";
import { hexOf, RAMPS, type Ramp } from "../palette.js";
import { wildTone } from "./grounds.js";

/** As the ground under it: the blades take the wild ground's exposure. */
const toneHex = (r: Ramp, t: number) => hexOf(wildTone(r, t));

/**
 * Standing grass in the smooth look: tapered blades in the grass ramp, close to the painted ground's own tones so a
 * lawn reads as one soft surface with a little life on it, not a field of dark specks. Tall grass is cooler and darker,
 * with pale gold heads, so it's never mistaken for the lawn.
 */
/** Short grass is sparser than the pixel look's: the painted ground carries the lawn, the blades only stir it. */
const SHORT_SHARE = 0.35;

export function smoothShortBlades(density = 1): BladeLook {
  return {
    root: toneHex(RAMPS.grass, 0.3), tip: toneHex(RAMPS.grass, 0.75), patch: toneHex(RAMPS.grass, 0.95),
    heightTiles: SHORT_GRASS_TILES * 0.8, density: density * SHORT_SHARE, tall: false, soft: true,
  };
}

export function smoothTallBlades(density = 1): BladeLook {
  return {
    root: toneHex(RAMPS.pine, -0.4), tip: toneHex(RAMPS.grass, 0.2), patch: toneHex(RAMPS.autumn, 0.6),
    heightTiles: TALL_GRASS_TILES, density, tall: true, soft: true,
  };
}
