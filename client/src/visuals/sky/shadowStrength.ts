/**
 * How much a cloud's shadow darkens what it falls on: the mood's shadow, by the sun's (or the moon's, fainter)
 * strength. In an arena it's capped, so the darkest patch costs the floor only about a tenth of its light on screen: a
 * fight stays easy to read wherever the clouds are. The grade's contrast deepens a shade about 1.6× on screen, hence
 * the cap is lower than a tenth.
 */
export const ARENA_SHADOW_MAX = 0.065;
/** By night the moon's shadows are this share of the sun's. */
const BY_NIGHT = 0.35;

export interface ShadowAsk {
  /** The mood's shadow at full sun (CloudLook.shadow). */
  shadow: number;
  /** The sun or moon lighting the ground, 0..1. */
  sunStrength: number;
  byDay: boolean;
  arena: boolean;
}

export function cloudShadowStrength({ shadow, sunStrength, byDay, arena }: ShadowAsk): number {
  const s = shadow * sunStrength * (byDay ? 1 : BY_NIGHT);
  return arena ? Math.min(s, ARENA_SHADOW_MAX) : s;
}
