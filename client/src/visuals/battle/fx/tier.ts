/**
 * How much the fight effects (fx/) may cost, by quality tier (the shared tier contract: visuals/quality.ts, once
 * it's in). Low is the game as it was: no new effects at all. Calm is the "reduce flashes and shake" setting.
 */
export type FxTier = "low" | "medium" | "high" | "ultra";

export interface FxBudget {
  /** The contact kit at all: flashes, rings, slash marks, shards, essence. */
  contact: boolean;
  /** Sparks per burst, as a share of a recipe's count. */
  sparkShare: number;
  /** The most cards (flashes, motes, puffs) alive at once; past it, new ones are skipped. */
  maxCards: number;
  /** Dust and splashes underfoot. */
  footwork: boolean;
  /** The tapering, hot-edged trail (off: the plain trail it was). */
  trailShape: boolean;
  /** Skills' glow pools on the floor, and the chant's gathering light. */
  skillGlow: boolean;
  /** How bright flashes are drawn (1: full). */
  flashShare: number;
  /** How much of the camera's punch and shake is kept (1: full). */
  shakeShare: number;
}

export const FX_TIERS: Record<FxTier, FxBudget> = {
  low: {
    contact: false, sparkShare: 1, maxCards: 0, footwork: false, trailShape: false, skillGlow: false,
    flashShare: 1, shakeShare: 1,
  },
  medium: {
    contact: true, sparkShare: 0.6, maxCards: 48, footwork: true, trailShape: true, skillGlow: false,
    flashShare: 1, shakeShare: 1,
  },
  high: {
    contact: true, sparkShare: 1, maxCards: 120, footwork: true, trailShape: true, skillGlow: true,
    flashShare: 1, shakeShare: 1,
  },
  ultra: {
    contact: true, sparkShare: 1.5, maxCards: 200, footwork: true, trailShape: true, skillGlow: true,
    flashShare: 1, shakeShare: 1,
  },
};

/** The setting: flashes dimmed to under a third, shake and punch to a quarter. */
export const CALM = { flashShare: 0.3, shakeShare: 0.25 } as const;

export function fxBudget(tier: FxTier, calm: boolean): FxBudget {
  const budget = FX_TIERS[tier];
  return calm ? { ...budget, flashShare: budget.flashShare * CALM.flashShare, shakeShare: CALM.shakeShare } : budget;
}

// Until the shared quality setting is in, the tier is "high" (a dev flag `?fx=low|medium|high|ultra` overrides it).
let tier: FxTier = "high";
let calm = false;
let current = fxBudget(tier, calm);

export const fxNow = (): FxBudget => current;
export const fxTierNow = (): FxTier => tier;
export const fxCalm = (): boolean => calm;

export function setFx(next: { tier?: FxTier; calm?: boolean }): void {
  tier = next.tier ?? tier;
  calm = next.calm ?? calm;
  current = fxBudget(tier, calm);
}

export function fxFlag(search: string): FxTier | null {
  const v = new URLSearchParams(search).get("fx");
  return v === "low" || v === "medium" || v === "high" || v === "ultra" ? v : null;
}

/** Keeps the calm setting in step with the player's (settings/camera.ts). */
export function followCalm(store: { get(): { calmFx: boolean }; subscribe(listener: () => void): unknown }): void {
  setFx({ calm: store.get().calmFx });
  store.subscribe(() => setFx({ calm: store.get().calmFx }));
}
