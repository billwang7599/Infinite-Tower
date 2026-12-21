import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Vec3 } from "@infinite-tower/shared";
import { daylightAt, directLightAt } from "./daylight.js";
import type { SkyLook } from "./sky.js";

/** Sky light onto the side away from the sun or moon: `share` of its intensity, from `elevationRad` up. */
export const FILL = { share: 0.22, elevationRad: 0.35 };

export interface SkyLights {
  ambient: Color3;
  skyLight: { diffuse: Color3; ground: Color3; intensity: number };
  body: { toLight: Vec3; diffuse: Color3; intensity: number };
  /** `direction`: the way its light travels, from the side away from the sun or moon, down. */
  fill: { direction: Vec3; intensity: number };
}

const luminance = (c: Color3) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

function rawLightsAt(look: SkyLook, fraction: number): SkyLights {
  const direct = directLightAt(fraction), day = daylightAt(fraction), { toLight } = direct;
  const fill = 1 + (look.moon.nightFill - 1) * day.night;
  const sunLit = direct.body === "sun";
  const bodyIntensity = direct.strength * (sunLit ? look.sun.intensity * day.sunScale : look.moon.intensity);
  const flat = Math.max(Math.hypot(toLight.x, toLight.z), 1e-6);
  const level = Math.cos(FILL.elevationRad) / flat;
  return {
    ambient: look.ambient.multiply(day.skyLight).scaleInPlace(fill),
    skyLight: {
      diffuse: look.skyLight.color.multiply(day.skyLight), ground: look.skyLight.ground.multiply(day.skyLight),
      intensity: look.skyLight.intensity * day.skyLightScale * fill,
    },
    body: { toLight, diffuse: sunLit ? look.sun.color.multiply(day.sunTint) : look.moon.color.clone(),
      intensity: bodyIntensity },
    fill: { direction: { x: toLight.x * level, y: -Math.sin(FILL.elevationRad), z: toLight.z * level },
      intensity: FILL.share * bodyIntensity },
  };
}

/** The sky's light on the ground. The scene's ambient isn't counted: it lands only on a material with an ambient colour of
 * its own (the town's walls), and the ground's (the terrain, an arena's floor) is Babylon's black. */
const skyLit = (l: SkyLights) => l.skyLight.intensity * luminance(l.skyLight.diffuse);

/** How steeply a light lower than the midnight moon counts less on the ground (groundLight), as a power. */
const LOW_LIGHT_FALLOFF = 4;

const height = (v: Vec3) => Math.max(0, v.y / Math.max(Math.hypot(v.x, v.y, v.z), 1e-6));

/**
 * The light on the ground, shade and all: the sky everywhere, the sun or moon and its fill by how high
 * they stand. A light lower than `fullHeight` (a sine) also leaves more of a wood, or of an arena's floor inside its
 * ring of stumps and trees, in its long shadows, so it counts less again, steeply (LOW_LIGHT_FALLOFF), by how much
 * lower: a moon at half the height lands under what its shade lets through.
 */
export function groundLight(l: SkyLights, fullHeight: number): number {
  const lit = (v: Vec3) => height(v) * Math.min(1, height(v) / Math.max(fullHeight, 1e-6)) ** LOW_LIGHT_FALLOFF;
  return skyLit(l) + l.body.intensity * luminance(l.body.diffuse) * lit(l.body.toLight)
    + l.fill.intensity * luminance(l.skyLight.diffuse) * height({ ...l.fill.direction, y: -l.fill.direction.y });
}

/**
 * The lights for a look at a time of day. Between the sun's going and the moon's climbing the ground would dip below
 * its midnight light (the Mistwood went darkest at dusk), so the sky light is lifted to make that up, and the ambient
 * with it: the evening is never darker than midnight, its low moon's long shadows counted, and the night keeps its own
 * light. Only the sky light is counted as reaching the ground (skyLit), so an open arena floor gets its share too.
 */
export function lightsAt(look: SkyLook, fraction: number): SkyLights {
  const lights = rawLightsAt(look, fraction);
  // Worked out each time: a look being blended toward another changes in place.
  const midnight = rawLightsAt(look, 0), moonHeight = height(midnight.body.toLight);
  const short = groundLight(midnight, moonHeight) - groundLight(lights, moonHeight), base = skyLit(lights);
  if (short > 0 && base > 0) {
    const lift = 1 + short / base;
    lights.ambient.scaleInPlace(lift);
    lights.skyLight.intensity *= lift;
  }
  return lights;
}
