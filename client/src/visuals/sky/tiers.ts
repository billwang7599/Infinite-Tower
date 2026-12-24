/**
 * What the sky costs at each quality tier. `clouds`: none (a plain sky), or a picture of them baked for the whole sky,
 * `mapPx` across, `strips` of it a frame each; `steps`/`lightSteps`: the bake's samples along a ray and toward the
 * sun; `shadows`: clouds' shadows on the ground.
 */
export type SkyTier = "low" | "medium" | "high" | "ultra";

export interface SkyCost {
  clouds: "none" | "baked";
  mapPx: number;
  strips: number;
  steps: number;
  lightSteps: number;
  shadows: boolean;
}

export const SKY_TIERS: Record<SkyTier, SkyCost> = {
  low: { clouds: "none", mapPx: 0, strips: 1, steps: 0, lightSteps: 0, shadows: false },
  medium: { clouds: "baked", mapPx: 1024, strips: 64, steps: 40, lightSteps: 4, shadows: true },
  high: { clouds: "baked", mapPx: 2048, strips: 64, steps: 56, lightSteps: 5, shadows: true },
  ultra: { clouds: "baked", mapPx: 2560, strips: 72, steps: 72, lightSteps: 6, shadows: true },
};

const TIERS = Object.keys(SKY_TIERS) as SkyTier[];

/** Dev tuning: `?skysteps=`, `?skylight=`, `?skypx=` override the tier's bake, to compare costs. */
export function tunedCost(search: string, cost: SkyCost): SkyCost {
  const q = new URLSearchParams(search), n = (k: string) => (q.has(k) ? Number(q.get(k)) : NaN);
  const pick = (k: string, v: number) => (Number.isFinite(n(k)) ? n(k) : v);
  return { ...cost, steps: pick("skysteps", cost.steps), lightSteps: pick("skylight", cost.lightSteps),
    mapPx: pick("skypx", cost.mapPx) };
}

/** The dev flag `?sky=<tier>` overrides the game's tier, so a look can be compared side by side. */
export function skyTierFrom(search: string, tier: SkyTier): SkyTier {
  const asked = new URLSearchParams(search).get("sky");
  return TIERS.find((t) => t === asked) ?? tier;
}
