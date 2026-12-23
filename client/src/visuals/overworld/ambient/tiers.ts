/**
 * What the ambient effects cost at each graphics tier: low draws none of them (today's game), medium the fires and
 * lamps with few particles, high and ultra everything with more.
 */
import type { ByTier, QualityTier } from "../../quality.js";

export interface AmbientBudget {
  /** Campfire flames, pools, embers and smoke; lamp and forge glow. */
  fires: boolean;
  /** Particles a fire, forge or chimney keeps in the air. */
  embersPerFire: number;
  smokePerFire: number;
  /** How many of the nearest fires, chimneys and lamps are given particles at once. */
  nearestEmitters: number;
  /** Motes of each kind of air life (fireflies, pollen, leaves...) kept round the camera; 0: none. */
  airMotes: number;
  /** The summoning pad's shimmer and its one-off flourish. */
  pad: boolean;
  /** Dust or grass bits kicked up by walkers' feet; 0: none. */
  footMotes: number;
}

export const AMBIENT: ByTier<AmbientBudget> = {
  low: { fires: false, embersPerFire: 0, smokePerFire: 0, nearestEmitters: 0, airMotes: 0, pad: false, footMotes: 0 },
  medium: { fires: true, embersPerFire: 6, smokePerFire: 12, nearestEmitters: 6, airMotes: 0, pad: true, footMotes: 0 },
  high: { fires: true, embersPerFire: 12, smokePerFire: 22, nearestEmitters: 10, airMotes: 70, pad: true, footMotes: 48 },
  ultra: { fires: true, embersPerFire: 18, smokePerFire: 30, nearestEmitters: 14, airMotes: 120, pad: true, footMotes: 72 },
};

export const budgetOf = (tier: QualityTier): AmbientBudget => AMBIENT[tier];

/** True when nothing ambient is drawn at all, so nothing is made. */
export const isOff = (b: AmbientBudget) => !b.fires && b.airMotes === 0 && !b.pad && b.footMotes === 0;
