import { SHORT_GRASS_TILES, TALL_GRASS_TILES, type BladeLook } from "../blades.js";
import { hexOf, mixRgb, RAMPS, tone } from "../palette.js";
import { wildTone } from "./grounds.js";

/**
 * The wild places' standing grass in the smooth look, made as the Grass Field's (blades.ts): short blades close to
 * the ground's own tones, sparse; tall grass bright over a deep root, so it stands out at a glance, day and night.
 */
const SHORT_SHARE = 0.35;

/** Mistwood's lawn leans to the pine ramp, as its floor does. */
export function mistwoodShortBlades(density = 1): BladeLook {
  const cool = (t: number) => hexOf(mixRgb(wildTone(RAMPS.grass, t), wildTone(RAMPS.pine, t + 0.1), 0.55));
  return {
    root: cool(0.2), tip: cool(0.7), patch: cool(0.9),
    heightTiles: SHORT_GRASS_TILES, density: density * SHORT_SHARE, tall: false, soft: true,
  };
}

/** Mistwood's reed beds: as bright as the Grass Field's tall grass, over the pine ramp's deep root. */
export function mistwoodTallBlades(density = 1): BladeLook {
  return {
    root: hexOf(wildTone(RAMPS.pine, -0.5)), tip: hexOf(tone(RAMPS.leaves, 0.8)), patch: hexOf(tone(RAMPS.leaves, 1.05)),
    heightTiles: TALL_GRASS_TILES, density, tall: true, soft: true,
  };
}

/** The quarry's dry scrub: pale straw stalks over dark earth, bright against the stone where the stone is pale. */
export function quarryTallBlades(density = 1): BladeLook {
  return {
    root: hexOf(wildTone(RAMPS.earth, -0.8)), tip: hexOf(tone(RAMPS.autumn, 0.75)), patch: hexOf(tone(RAMPS.gold, 0.9)),
    heightTiles: TALL_GRASS_TILES, density, tall: true, soft: true,
  };
}
