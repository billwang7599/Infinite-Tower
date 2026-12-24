/**
 * How a fire's or lamp's light (the map's point lights) joins the rest of the light on scenery. Babylon sums every
 * light, clamps the sum at 1 per channel and then lays it over the picture: at dusk, when the sky's red is already near
 * 1, a fire's extra red was cut while its green still added, so the pale quarry floor round the fire read olive. Here
 * the sun, moon, sky and ambient are drawn exactly as before (clamp and soft cap and all). The fire adds as much light
 * as the old clamp let it show (by brightness), but in its own colour: where nothing clipped that is the fire itself,
 * as before; where a channel clipped, the same faint glow, warm instead of olive, so the glow keeps its size and
 * falloff. A channel pushed past 1 bends the whole light down alike (hue kept) to a little past 1, and the drawn colour
 * gets the soft cap's ceiling (toon/cap.ts) the same way. With no fire light reaching a pixel, it is drawn as before.
 */
import { CAP } from "../toon/cap.js";

export type Rgb = readonly [number, number, number];

/** How far past 1 a fire may push the light on a surface: the old clamp allowed exactly 1. */
export const FIRE_LIGHT_ROOM = 0.3;

const peak = (c: Rgb) => Math.max(c[0], c[1], c[2]);
const LUMA: Rgb = [0.2126, 0.7152, 0.0722];
const times = (a: Rgb, b: Rgb): Rgb => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
const luma = (c: Rgb) => LUMA[0] * c[0] + LUMA[1] * c[1] + LUMA[2] * c[2];

/** A value past `knee` bent smoothly toward `knee + room`. */
const bend = (v: number, knee: number, room: number) => knee + room * (1 - Math.exp(-(v - knee) / room));

/**
 * The drawn colour: `sky`, the light Babylon uses today without the fire (already clamped to 0..1); `fire`, the fire's
 * light × the material's diffuse colour, unclamped; `base`, the picture.
 */
export function fireMix(sky: Rgb, fire: Rgb, base: Rgb): Rgb {
  const plain: Rgb = [sky[0] * base[0], sky[1] * base[1], sky[2] * base[2]];
  if (fire[0] <= 0 && fire[1] <= 0 && fire[2] <= 0) return plain;
  // What the old clamp let the fire show, and the fire scaled to that brightness.
  const shown: Rgb = [Math.min(sky[0] + fire[0], 1) - sky[0], Math.min(sky[1] + fire[1], 1) - sky[1], Math.min(sky[2] + fire[2], 1) - sky[2]];
  const s = luma(times(shown, base)) / Math.max(luma(times(fire, base)), 1e-6);
  const light: Rgb = [sky[0] + fire[0] * s, sky[1] + fire[1] * s, sky[2] + fire[2] * s];
  const top = peak(light), k = top <= 1 ? 1 : bend(top, 1, FIRE_LIGHT_ROOM) / top;
  const lit: Rgb = [light[0] * k * base[0], light[1] * k * base[1], light[2] * k * base[2]];
  const litTop = peak(lit), knee = Math.max(CAP.knee, peak(plain));
  if (litTop <= knee) return lit;
  const c = bend(litTop, knee, Math.max(CAP.ceiling - knee, 0.02)) / litTop;
  return [lit[0] * c, lit[1] * c, lit[2] * c];
}

const f = (x: number) => x.toFixed(4);

/** fireMix in GLSL, as `fireMix(sky, fire, base)`, for a pixel that has fire light. */
export const FIRE_MIX_GLSL = `float fireBend(float v, float knee, float room) {
  return knee + room * (1.0 - exp(-(v - knee) / room));
}
vec3 fireMix(vec3 sky, vec3 fire, vec3 base) {
  const vec3 fireLuma = vec3(${f(LUMA[0])}, ${f(LUMA[1])}, ${f(LUMA[2])});
  vec3 fireShown = min(sky + fire, vec3(1.0)) - sky;
  vec3 fireLight = sky + fire * (dot(fireShown * base, fireLuma) / max(dot(fire * base, fireLuma), 1e-6));
  float fireTop = max(max(fireLight.r, fireLight.g), fireLight.b);
  if (fireTop > 1.0) fireLight *= fireBend(fireTop, 1.0, ${f(FIRE_LIGHT_ROOM)}) / fireTop;
  vec3 fireLit = fireLight * base;
  vec3 firePlain = sky * base;
  float fireLitTop = max(max(fireLit.r, fireLit.g), fireLit.b);
  float fireKnee = max(${f(CAP.knee)}, max(max(firePlain.r, firePlain.g), firePlain.b));
  if (fireLitTop <= fireKnee) return fireLit;
  return fireLit * (fireBend(fireLitTop, fireKnee, max(${f(CAP.ceiling)} - fireKnee, 0.02)) / fireLitTop);
}`;
