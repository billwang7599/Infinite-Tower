/**
 * What the sky costs at each quality tier. `clouds`: none (today's plain sky), flat painted layers, or a raymarch;
 * `scale`: the cloud pass's share of the screen's resolution (each way); `steps`/`lightSteps`: the march's samples
 * along the view and toward the sun; `shadows`: clouds' shadows on the ground.
 */
export type SkyTier = "low" | "medium" | "high" | "ultra";

export interface SkyCost {
  clouds: "none" | "layered" | "marched";
  scale: number;
  steps: number;
  lightSteps: number;
  shadows: boolean;
}

export const SKY_TIERS: Record<SkyTier, SkyCost> = {
  low: { clouds: "none", scale: 0.25, steps: 0, lightSteps: 0, shadows: false },
  medium: { clouds: "layered", scale: 0.33, steps: 0, lightSteps: 0, shadows: true },
  high: { clouds: "marched", scale: 0.5, steps: 28, lightSteps: 4, shadows: true },
  ultra: { clouds: "marched", scale: 0.5, steps: 48, lightSteps: 6, shadows: true },
};

const TIERS = Object.keys(SKY_TIERS) as SkyTier[];

/** The dev flag `?sky=<tier>` overrides the game's tier, so a look can be compared side by side. */
export function skyTierFrom(search: string, tier: SkyTier): SkyTier {
  const asked = new URLSearchParams(search).get("sky");
  return TIERS.find((t) => t === asked) ?? tier;
}
