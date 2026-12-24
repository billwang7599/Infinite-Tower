import { SHORT_GRASS_TILES, TALL_GRASS_TILES, type BladeLook } from "../blades.js";
import { hexOf, mixRgb, RAMPS, tone, type Ramp } from "../palette.js";
import { wildTone } from "./grounds.js";

/** As the ground under it: the blades take the wild ground's exposure. */
const toneHex = (r: Ramp, t: number) => hexOf(wildTone(r, t));

/**
 * Standing grass in the smooth look: tapered blades in the grass ramp, close to the painted ground's own tones so a
 * lawn reads as one soft surface with a little life on it, not a field of dark specks. Tall grass is a dense stand of
 * bright yellow-green leaf blades over a deep green root, so it stands out from the lawn at a glance, day and night.
 */
/** Short grass is sparser than the pixel look's: the painted ground carries the lawn, the blades only stir it. */
const SHORT_SHARE = 0.35;

export function smoothShortBlades(density = 1): BladeLook {
  return {
    root: toneHex(RAMPS.grass, 0.75), tip: toneHex(RAMPS.leaves, 0.85), patch: toneHex(RAMPS.leaves, 1),
    heightTiles: SHORT_GRASS_TILES, density: density * SHORT_SHARE, tall: false, soft: true,
  };
}

export function smoothTallBlades(density = 1): BladeLook {
  return {
    root: toneHex(RAMPS.grass, -0.35), tip: hexOf(mixRgb(tone(RAMPS.leaves, 0.55), tone(RAMPS.gold, 0.6), 0.35)),
    patch: hexOf(mixRgb(tone(RAMPS.leaves, 0.75), tone(RAMPS.plaster, 0.6), 0.35)),
    heightTiles: TALL_GRASS_TILES, density, tall: true, soft: true,
  };
}
