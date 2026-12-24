/**
 * The light on an unlit picture (a pixel person, a flower) under the opened exposure (mood/noon.ts). The land's colours
 * are deep, so by day the exposure opens a long way for them; a pale face or petal at the same light blew out to white
 * and lost its features. So a picture's light stops where, exposed, its palest colour is drawn just under white.
 */
import type { Color3 } from "@babylonjs/core/Maths/math.color.js";

/** The brightest a picture's own white is drawn, exposed (linear). */
export const SPRITE_WHITE = 0.95;

/** The most light (gamma space, its strongest channel) a picture takes at this exposure. */
export const spriteLightMost = (exposure: number): number => Math.min(1, (SPRITE_WHITE / Math.max(exposure, 1e-3)) ** (1 / 2.2));

/** `light` with each channel held under 1, as a picture's texture takes it, then its strongest under the most. */
export function holdSpriteLight(light: Color3, exposure: number): Color3 {
  light.clampToRef(0, 1, light);
  const top = Math.max(light.r, light.g, light.b), most = spriteLightMost(exposure);
  return top > most ? light.scaleInPlace(most / top) : light;
}
