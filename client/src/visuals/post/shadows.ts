/**
 * The sun's (and moon's) shadows by quality tier: softer edges (a wider PCF filter) on high and up, a finer map on
 * ultra. The filter is a shader define, so it's set only as a scene is built, never on a step down mid-fight; low
 * and medium keep today's shadows.
 */
import type { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { ByTier, QualityTier } from "../quality.js";

interface SunShadowCost { filter: number; mapPx: number | null }

const SUN_SHADOWS: ByTier<SunShadowCost> = {
  low: { filter: ShadowGenerator.QUALITY_MEDIUM, mapPx: null },
  medium: { filter: ShadowGenerator.QUALITY_MEDIUM, mapPx: null },
  high: { filter: ShadowGenerator.QUALITY_HIGH, mapPx: null },
  ultra: { filter: ShadowGenerator.QUALITY_HIGH, mapPx: 4096 },
};

export function sunShadowsFor(scene: Scene, tier: QualityTier): void {
  const body = scene.getLightByName("sky-body") as DirectionalLight | null;
  const shadows = body?.getShadowGenerator() as ShadowGenerator | null;
  if (!shadows) return;
  const cost = SUN_SHADOWS[tier];
  if (shadows.filteringQuality !== cost.filter) shadows.filteringQuality = cost.filter;
  const map = shadows.getShadowMap();
  if (cost.mapPx && map && map.getSize().width !== cost.mapPx) map.resize(cost.mapPx);
}
