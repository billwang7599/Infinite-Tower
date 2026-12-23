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
  high: { clouds: "marched", scale: 0.25, steps: 26, lightSteps: 2, shadows: true },
  ultra: { clouds: "marched", scale: 0.4, steps: 36, lightSteps: 4, shadows: true },
};

const TIERS = Object.keys(SKY_TIERS) as SkyTier[];

/** Dev tuning: `?skysteps=`, `?skylight=`, `?skyscale=` override the tier's march, to compare costs. */
export function tunedCost(search: string, cost: SkyCost): SkyCost {
  const q = new URLSearchParams(search), n = (k: string) => (q.has(k) ? Number(q.get(k)) : NaN);
  const pick = (k: string, v: number) => (Number.isFinite(n(k)) ? n(k) : v);
  return { ...cost, steps: pick("skysteps", cost.steps), lightSteps: pick("skylight", cost.lightSteps),
    scale: pick("skyscale", cost.scale) };
}

/** The dev flag `?sky=<tier>` overrides the game's tier, so a look can be compared side by side. */
export function skyTierFrom(search: string, tier: SkyTier): SkyTier {
  const asked = new URLSearchParams(search).get("sky");
  return TIERS.find((t) => t === asked) ?? tier;
}
