/**
 * What the water draws at each quality tier. Low is the water as it was (flow-mapped ripples, a fresnel to the fog's
 * colour); medium adds the detail that costs only shader math; high and ultra add a planar reflection, drawn at a
 * share of the screen's size.
 */
export type WaterTierName = "low" | "medium" | "high" | "ultra";

export interface WaterTier {
  /** Travelling waves, a sky gradient, sun and moon glitter, caustics, lapping foam, wakes, the bog's scum. */
  detail: boolean;
  /** The planar reflection's size as a share of the screen's; 0 for none (a sky-coloured fresnel instead). */
  mirrorScale: number;
}

export const WATER_TIERS: Record<WaterTierName, WaterTier> = {
  low: { detail: false, mirrorScale: 0 },
  medium: { detail: true, mirrorScale: 0 },
  high: { detail: true, mirrorScale: 0.5 },
  ultra: { detail: true, mirrorScale: 0.75 },
};

const NAMES = Object.keys(WATER_TIERS) as WaterTierName[];
const isTier = (v: unknown): v is WaterTierName => NAMES.includes(v as WaterTierName);

let picked: WaterTierName | null = null;

/** Until the game's quality setting lands: `?water=low|medium|high|ultra` picks one (dev), else high. */
export function waterTier(): WaterTierName {
  if (picked) return picked;
  const asked = typeof location === "undefined" ? null : new URLSearchParams(location.search).get("water");
  return isTier(asked) ? asked : "high";
}

export function setWaterTier(tier: WaterTierName): void {
  picked = tier;
}
