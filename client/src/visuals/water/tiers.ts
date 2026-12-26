/**
 * What the water draws at each quality tier. Low is the water as it was (flow-mapped ripples, a fresnel to the fog's
 * colour); medium and up add the detail, which costs only shader math. No tier draws the scene twice: a planar
 * mirror measured several ms a frame, so the sky is reflected by direction instead.
 */
import { quality, type QualityTier } from "../quality.js";

export type WaterTierName = QualityTier;

export interface WaterTier {
  /** Travelling waves, a sky gradient, sun and moon glitter, caustics, lapping foam, wakes, the bog's scum. */
  detail: boolean;
  /** How far reflections of the scene are marched across the screen (m), falling back to the sky; 0: the sky only. */
  reflectM: number;
}

export const WATER_TIERS: Record<WaterTierName, WaterTier> = {
  low: { detail: false, reflectM: 0 },
  medium: { detail: true, reflectM: 0 },
  high: { detail: true, reflectM: 24 },
  ultra: { detail: true, reflectM: 40 },
};

const NAMES = Object.keys(WATER_TIERS) as WaterTierName[];
const isTier = (v: unknown): v is WaterTierName => NAMES.includes(v as WaterTierName);

/** The dev flag `?water=<tier>` overrides the game's quality tier, so a look can be compared side by side. */
export function waterTierFrom(search: string, tier: QualityTier): WaterTierName {
  const asked = new URLSearchParams(search).get("water");
  return isTier(asked) ? asked : tier;
}

const search = () => (typeof location === "undefined" ? "" : location.search);

/** Dev only: the console's `waterTier("low")` pins one over everything; null follows the game again. */
let pinned: WaterTierName | null = null;
const listeners = new Set<(tier: WaterTierName) => void>();

/** The pin, else `?water=`, else the game's quality tier (which `?quality=` may set). */
export function waterTier(): WaterTierName {
  return pinned ?? waterTierFrom(search(), quality.tier());
}

export function pinWaterTier(tier: WaterTierName | null): void {
  pinned = tier;
  tell();
}

/** Hears the water's tier on every change of the quality setting or the pin. Returns the unsubscribe. */
export function followWaterTier(apply: (tier: WaterTierName) => void): () => void {
  listeners.add(apply);
  return () => listeners.delete(apply);
}

function tell(): void {
  const tier = waterTier();
  for (const listener of listeners) listener(tier);
}

quality.onChange(tell);
