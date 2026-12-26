import type { Theme } from "@infinite-tower/shared";
import { quality, type ByTier } from "../quality.js";

/**
 * The smooth painted look (the redesign's sample, look B): no visible pixels in the world, soft painted ground,
 * rounded shapes, filtered textures, all in the palette's ramps (regions/palette.ts). On unless `?smooth=0` asks for
 * the overworld as it was drawn before, for comparing.
 */
export const smoothIn = (search: string): boolean => new URLSearchParams(search).get("smooth") !== "0";

export const SMOOTH_ON = typeof location === "undefined" || smoothIn(location.search);

/** The places painted in the smooth look: all of them, so walking between regions never changes style. */
export const SMOOTH_THEMES: ReadonlySet<Theme> = new Set<Theme>([
  "kingdom", "grass-field", "mistwood", "quarry", "orchard", "mere", "moor", "loomsend",
]);

export const smoothTheme = (theme: Theme): boolean => SMOOTH_ON && SMOOTH_THEMES.has(theme);

/**
 * The smooth ground's painted pixels a tile: enough that a stone's joint stays a clean soft line up close. Low paints
 * at the old ground's size, and skips the contact shade, so it costs what it did.
 */
export const SMOOTH_GROUND: ByTier<{ pxPerTile: number; contact: boolean }> = {
  low: { pxPerTile: 16, contact: false },
  medium: { pxPerTile: 32, contact: true },
  high: { pxPerTile: 32, contact: true },
  ultra: { pxPerTile: 32, contact: true },
};

export const smoothGround = () => quality.pick(SMOOTH_GROUND);

/**
 * The smooth models' paint as lit: a little under the palette's own, as the cel models are (models/load.ts), since a
 * model's lit side takes the sun and sky together; less taken off, as these have their shade painted in.
 */
export const SMOOTH_MODEL_TONE = 0.74;
