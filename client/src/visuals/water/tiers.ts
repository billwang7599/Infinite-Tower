/**
 * What the water draws at each quality tier. Low is the water as it was (flow-mapped ripples, a fresnel to the fog's
 * colour); medium and up add the detail, which costs only shader math. No tier draws the scene twice: a planar
 * mirror measured several ms a frame, so the sky is reflected by direction instead.
 */
export type WaterTierName = "low" | "medium" | "high" | "ultra";

export interface WaterTier {
  /** Travelling waves, a sky gradient, sun and moon glitter, caustics, lapping foam, wakes, the bog's scum. */
  detail: boolean;
}

export const WATER_TIERS: Record<WaterTierName, WaterTier> = {
  low: { detail: false },
  medium: { detail: true },
  high: { detail: true },
  ultra: { detail: true },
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
