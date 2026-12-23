/**
 * The air's maths, shared by the atmosphere pass's shader (atmosphereShader.ts, which mirrors it in GLSL) and its
 * tests: how light scatters toward the eye, how thick a ground-hugging fog is along a ray, and how thick the air is
 * by the time of day and the place's mood. And what each quality tier spends on it.
 */
import { smoothstep } from "@infinite-tower/shared";
import type { ByTier } from "../quality.js";

/** Henyey-Greenstein: the share of light turned by `mu` (cos of the angle between the light and the view), per sr. */
export function hgPhase(mu: number, g: number): number {
  const d = 1 + g * g - 2 * g * mu;
  return (1 - g * g) / (4 * Math.PI * d * Math.sqrt(d));
}

/** Forward-leaning haze plus a softer even part, so shade still catches a little light away from the sun. */
export const PHASE = { forward: 0.72, wide: 0.25, forwardShare: 0.55 } as const;

export function scatterPhase(mu: number): number {
  return PHASE.forwardShare * hgPhase(mu, PHASE.forward) + (1 - PHASE.forwardShare) * hgPhase(mu, PHASE.wide);
}

export interface HeightFog { density: number; falloffM: number; baseY: number }

/** ∫ density · e^(−(y − baseY) / falloff) along a ray from height `y0`, rising `dirY` per metre, `distM` long. */
export function heightFogDepth(y0: number, dirY: number, distM: number, f: HeightFog): number {
  const start = f.density * Math.exp(-(y0 - f.baseY) / f.falloffM);
  const k = dirY / f.falloffM;
  if (Math.abs(k * distM) < 1e-5) return start * distM;
  return (start * (1 - Math.exp(-k * distM))) / k;
}

/** The air's scattering density per metre, before the place's mood scales it. */
export const AIR = {
  /** × the mood's fog density: a misty place has thick air. */
  perFog: 1.6,
  /** The low sun's extra (dew and dust at dawn and dusk), at its fullest under `lowSunDeg`. */
  lowSun: 1.5, lowSunDeg: [2, 22] as const,
  /** At night, the moon's air: thinner, so moonbeams are hints, not walls. */
  night: 0.55,
};

export function airDensity(at: { sunAltDeg: number; fogDensity: number; night: number }): number {
  const low = 1 - smoothstep(AIR.lowSunDeg[0], AIR.lowSunDeg[1], Math.max(at.sunAltDeg, AIR.lowSunDeg[0]));
  const day = 1 + AIR.lowSun * low * (1 - at.night);
  return at.fogDensity * AIR.perFog * (day * (1 - at.night) + AIR.night * at.night);
}

export interface AtmosphereCost {
  /** Off: the game as before the tiers, at no cost. */
  on: boolean;
  /** Steps marched through the sun's shadow map for light shafts; 0: no shafts, only the glowing fog. */
  shaftSteps: number;
  /** Of the screen's size, each side. */
  resolution: number;
  /** How far shafts are marched, m. */
  reachM: number;
}

export const ATMOSPHERE: ByTier<AtmosphereCost> = {
  low: { on: false, shaftSteps: 0, resolution: 0.5, reachM: 0 },
  medium: { on: true, shaftSteps: 0, resolution: 0.5, reachM: 0 },
  high: { on: true, shaftSteps: 20, resolution: 0.5, reachM: 70 },
  ultra: { on: true, shaftSteps: 36, resolution: 0.5, reachM: 90 },
};
