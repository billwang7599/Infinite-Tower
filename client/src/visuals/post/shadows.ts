/**
 * The sun's (and moon's) shadows by quality tier: on high and up they harden at the foot and soften with distance
 * from what casts them (percentage-closer soft shadows), so a post's shadow is crisp where it stands and a tree
 * crown's is a soft dapple on the ground; a finer map on ultra. The filter is a shader define, so it's set only as a scene is built, never on a step down mid-fight; low
 * and medium keep today's shadows.
 */
import type { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { ByTier, QualityTier } from "../quality.js";
import { lightOff } from "./lightOff.js";
import { softenEdges } from "./softEdge.js";

interface SunShadowCost {
  filter: number;
  mapPx: number | null;
  /** The sun's size as a share of the shadow map: how fast a shadow softens with distance; 0 keeps plain PCF. */
  softness: number;
}

const SUN_SHADOWS: ByTier<SunShadowCost> = {
  low: { filter: ShadowGenerator.QUALITY_MEDIUM, mapPx: null, softness: 0 },
  medium: { filter: ShadowGenerator.QUALITY_MEDIUM, mapPx: null, softness: 0 },
  high: { filter: ShadowGenerator.QUALITY_MEDIUM, mapPx: null, softness: 0.014 },
  ultra: { filter: ShadowGenerator.QUALITY_HIGH, mapPx: 4096, softness: 0.014 },
};

/** `edge`: the least half-width of a soft shadow's edge, as a share of the map (softEdge.ts); 0 leaves it Babylon's. */
export function sunShadowsFor(scene: Scene, tier: QualityTier, edge = 0): void {
  const body = scene.getLightByName("sky-body") as DirectionalLight | null;
  const shadows = body?.getShadowGenerator() as ShadowGenerator | null;
  if (!shadows) return;
  const cost = SUN_SHADOWS[tier];
  const soft = cost.softness > 0 && !lightOff("soft");
  if (soft !== shadows.useContactHardeningShadow) shadows.useContactHardeningShadow = soft;
  if (soft) shadows.contactHardeningLightSizeUVRatio = cost.softness;
  softenEdges(shadows, soft ? edge : 0);
  if (shadows.filteringQuality !== cost.filter) shadows.filteringQuality = cost.filter;
  const map = shadows.getShadowMap();
  if (cost.mapPx && map && map.getSize().width !== cost.mapPx) map.resize(cost.mapPx);
}
