/**
 * How a fire's or lamp's light (the map's point lights) joins the rest of the light on scenery. Babylon sums every
 * light, clamps the sum at 1 per channel and then lays it over the picture: at dusk, when the sky's red is already near
 * 1, a fire's extra red was cut while its green still added, so the pale quarry floor round the fire read olive. Here
 * the sun, moon, sky and ambient are drawn exactly as before (clamp and soft cap and all); the fire is summed on its
 * own and added on top of the drawn colour, with the whole colour scaled (never one channel clipped) to stay under the
 * soft cap's ceiling (toon/cap.ts). With no fire light reaching a pixel, it is drawn as before, bit for bit.
 */
import { CAP } from "../toon/cap.js";

export type Rgb = readonly [number, number, number];

const peak = (c: Rgb) => Math.max(c[0], c[1], c[2]);

/**
 * The drawn colour: `sky`, what Babylon draws today without the fire (its light, clamped, × the picture); `fire`, the
 * fire's light × the material's diffuse colour × the picture, unclamped.
 */
export function fireMix(sky: Rgb, fire: Rgb): Rgb {
  if (fire[0] <= 0 && fire[1] <= 0 && fire[2] <= 0) return sky;
  const sum: Rgb = [sky[0] + fire[0], sky[1] + fire[1], sky[2] + fire[2]];
  const top = peak(sum), knee = Math.max(CAP.knee, peak(sky));
  if (top <= knee) return sum;
  const room = Math.max(CAP.ceiling - knee, 0.02);
  const k = (knee + room * (1 - Math.exp(-(top - knee) / room))) / top;
  return [sum[0] * k, sum[1] * k, sum[2] * k];
}

const f = (x: number) => x.toFixed(4);

/** fireMix in GLSL, as `fireMix(sky, fire)`. */
export const FIRE_MIX_GLSL = `vec3 fireMix(vec3 sky, vec3 fire) {
  vec3 fireSum = sky + fire;
  float fireTop = max(max(fireSum.r, fireSum.g), fireSum.b);
  float fireKnee = max(${f(CAP.knee)}, max(max(sky.r, sky.g), sky.b));
  if (fireTop <= fireKnee) return fireSum;
  float fireRoom = max(${f(CAP.ceiling)} - fireKnee, 0.02);
  return fireSum * ((fireKnee + fireRoom * (1.0 - exp(-(fireTop - fireKnee) / fireRoom))) / fireTop);
}`;
