import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Vec3 } from "@infinite-tower/shared";
import { daylightAt, directLightAt } from "./daylight.js";
import { drawnLuminance } from "../mood/grade.js";
import type { SkyLook } from "./sky.js";

/** Sky light onto the side away from the sun or moon: `share` of its intensity, from `elevationRad` up. */
export const FILL = { share: 0.22, elevationRad: 0.35 };

export interface SkyLights {
  ambient: Color3;
  skyLight: { diffuse: Color3; ground: Color3; intensity: number };
  body: { toLight: Vec3; diffuse: Color3; intensity: number; sun: boolean };
  /** `direction`: the way its light travels, from the side away from the sun or moon, down. */
  fill: { direction: Vec3; intensity: number };
}

/** × the ambient by day: it lies on a wall in shade and in sun alike, so at full it flattened the town. */
const DAY_AMBIENT = 0.65;

const WHITE = new Color3(1, 1, 1);
const luminance = (c: Color3) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/** The sun's weakest channel is kept at least this share of its strongest. A fighter's toon light shows the light's hue
 * unclamped, and a low sun near three times as red as blue drew the green Kobold yellow and blue cloth brown. */
export const SUN_LEAST_SHARE = 0.6;

/** `c` moved toward the grey of its own luminance until its weakest channel is `least` of its strongest. */
export function withLeastShare(c: Color3, least: number): Color3 {
  const hi = Math.max(c.r, c.g, c.b), lo = Math.min(c.r, c.g, c.b), grey = luminance(c);
  if (hi <= 0 || lo >= least * hi) return c;
  // (grey + k(lo - grey)) = least × (grey + k(hi - grey)), solved for k.
  const k = (grey * (least - 1)) / (lo - grey - least * (hi - grey));
  return new Color3(grey + k * (c.r - grey), grey + k * (c.g - grey), grey + k * (c.b - grey));
}

/** How far toward violet the sky light may lean, as a share of the gap between its red and blue that its green may fall
 * below their mean: a third keeps the moods' sky blues (hue about 230 or less) as they are. */
export const SKY_VIOLET_SHARE = 1 / 3;

/**
 * `c` at its own luminance, with its green lifted to at least the mean of its red and blue less SKY_VIOLET_SHARE of
 * their gap: never violet or pink. In the sun's shadow the ground has only the sky light, and the dust mood's lavender
 * sky by the low sun's peach or mauve light drew the ruins' warm grey flagstones red-pink in every long shadow, at dusk
 * and dawn; shade is the cool side of a warm key over a cool fill (moods.ts), so a sky blue or grey.
 */
export function withoutPink(c: Color3): Color3 {
  const least = (c.r + c.b) / 2 - SKY_VIOLET_SHARE * Math.abs(c.b - c.r);
  if (c.g >= least) return c;
  const lifted = new Color3(c.r, least, c.b), y = luminance(lifted);
  return y > 0 ? lifted.scaleInPlace(luminance(c) / y) : lifted;
}

function rawLightsAt(look: SkyLook, fraction: number): SkyLights {
  const direct = directLightAt(fraction), day = daylightAt(fraction), { toLight } = direct;
  const fill = 1 + (look.moon.nightFill - 1) * day.night;
  const tint = Color3.Lerp(WHITE, look.moon.skyTint, day.night);
  const sunLit = direct.body === "sun";
  const bodyIntensity = direct.strength * (sunLit ? look.sun.intensity * day.sunScale : look.moon.intensity);
  const flat = Math.max(Math.hypot(toLight.x, toLight.z), 1e-6);
  const level = Math.cos(FILL.elevationRad) / flat;
  return {
    ambient: look.ambient.multiply(day.skyLight).scaleInPlace(fill * (DAY_AMBIENT + (1 - DAY_AMBIENT) * day.night)),
    skyLight: {
      diffuse: withoutPink(look.skyLight.color.multiply(day.skyLight).multiplyInPlace(tint)), ground: look.skyLight.ground.multiply(day.skyLight),
      intensity: look.skyLight.intensity * day.skyLightScale * fill,
    },
    body: { toLight, diffuse: sunLit ? withLeastShare(look.sun.color.multiply(day.sunTint), look.sun.leastShare ?? SUN_LEAST_SHARE) : look.moon.color.clone(),
      intensity: bodyIntensity, sun: sunLit },
    fill: { direction: { x: toLight.x * level, y: -Math.sin(FILL.elevationRad), z: toLight.z * level },
      intensity: FILL.share * bodyIntensity },
  };
}

/** The sky's colour at the horizon (and the fog's) at a time of day: the look's, by the day's, and its night tint. */
export function skyColorAt(look: SkyLook, fraction: number): Color3 {
  const day = daylightAt(fraction);
  return look.sky.multiply(day.sky).multiplyInPlace(Color3.Lerp(WHITE, look.moon.airTint, day.night));
}

/** How steeply a light lower than the midnight moon counts less on the ground (groundLight), as a power: the moon's
 * steeply, the sun's gently, since a low sun is still the day's light and its own long shadows are drawn (the sky light
 * lifted under it washed them out at sunset). The sun fades out before the moon comes in, so the handover is smooth. */
const LOW_LIGHT_FALLOFF = { moon: 4, sun: 1 };
/** How finely the lift that keeps a floor's look up to midnight's is worked out, as halvings (seenLift). */
const SEEN_LIFT_STEPS = 16;
/** The shares of the light a floor is weighed under (seenLift): full, and a frame's vignetted corners or the floor's
 * darker patches, deeper in the tone mapper's toe. */
const SEEN_SHARES = [1, 0.5];

const height = (v: Vec3) => Math.max(0, v.y / Math.max(Math.hypot(v.x, v.y, v.z), 1e-6));

/**
 * The light on the ground, shade and all, by colour: the sky everywhere, the sun or moon and its fill by how high
 * they stand. The scene's ambient isn't counted: it lands only on a material with an ambient colour of its own (the
 * town's walls), and the ground's (the terrain, an arena's floor) is Babylon's black. A light lower than `fullHeight`
 * (a sine) also leaves more of a wood, or of an arena's floor inside its ring of stumps and trees, in its long shadows,
 * so it counts less again (LOW_LIGHT_FALLOFF, steeply for the moon), by how much lower: a moon at half the height lands under what
 * its shade lets through. `skyScale`: × the sky light.
 */
function groundLight(l: SkyLights, fullHeight: number, skyScale = 1): Color3 {
  const h = height(l.body.toLight), falloff = l.body.sun ? LOW_LIGHT_FALLOFF.sun : LOW_LIGHT_FALLOFF.moon;
  const lit = h * Math.min(1, h / Math.max(fullHeight, 1e-6)) ** falloff;
  const fill = l.fill.intensity * height({ ...l.fill.direction, y: -l.fill.direction.y });
  return l.skyLight.diffuse.scale(l.skyLight.intensity * skyScale + fill)
    .addInPlace(l.body.diffuse.scale(l.body.intensity * lit));
}

/**
 * How far the sky light must be lifted for `floor` to be drawn as bright as at midnight: the tone mapper's toe takes
 * more of a grey dusk light than of the moon's blue, so the same light reads darker (the stone ruins' flagstones did).
 */
function seenLift(floor: Color3, exposure: number, lights: SkyLights, midnight: Color3, fullHeight: number,
  from: number): number {
  const seen = (light: Color3) => drawnLuminance(floor.multiply(light), exposure);
  const goal = seen(midnight);
  if (seen(groundLight(lights, fullHeight, from)) >= goal) return from;
  let low = from, high = from * 2;
  while (seen(groundLight(lights, fullHeight, high)) < goal && high < from * 64) high *= 2;
  for (let i = 0; i < SEEN_LIFT_STEPS; i++) {
    const mid = (low + high) / 2;
    if (seen(groundLight(lights, fullHeight, mid)) >= goal) high = mid;
    else low = mid;
  }
  return high;
}

/** The shade is drawn at most this share of the floor its sun or moon lights (a material clamps light at 1 before its
 * texture, so a sky light lifted past that draws shade and light alike, and no shadow shows). Under the test's 0.8. */
const SHADE_SHOWS = 0.78;
/** A sun or moon fainter than this on flat ground (its luminance there) casts no shadow worth keeping: at the handover
 * at dawn and dusk the evening's lift wins, so it's never darker than midnight. */
export const CASTS_SHADOW = 0.2;
const clamped = (c: Color3) => luminance(c.clampToRef(0, 1, new Color3()));

/** The most the sky light may be lifted and still leave the sun's or moon's shadows showing on flat ground; never under
 * 1 (no lift), so a sun or moon too faint to cast a shadow (the handover at dawn and dusk) changes nothing. */
function shadowedLift(l: SkyLights): number {
  const body = l.body.diffuse.scale(l.body.intensity * height(l.body.toLight));
  const fill = l.fill.intensity * height({ ...l.fill.direction, y: -l.fill.direction.y });
  const shows = (lift: number) => {
    const shade = l.skyLight.diffuse.scale(l.skyLight.intensity * lift + fill);
    return clamped(shade) <= SHADE_SHOWS * clamped(shade.add(body));
  };
  if (luminance(body) < CASTS_SHADOW || shows(64)) return 64;
  if (!shows(1)) return 1;
  let low = 1, high = 64;
  for (let i = 0; i < SEEN_LIFT_STEPS; i++) {
    const mid = (low + high) / 2;
    if (shows(mid)) low = mid;
    else high = mid;
  }
  return low;
}

/**
 * The lights for a look at a time of day. Between the sun's going and the moon's climbing the ground would dip below
 * its midnight light (the Mistwood went darkest at dusk), so the sky light is lifted to make that up, and the ambient
 * with it: the evening is never darker than midnight, its low moon's long shadows counted, and the night keeps its own
 * light. A look with a `floor` (an arena's) is lifted until that floor is drawn as bright as at midnight.
 */
export function lightsAt(look: SkyLook, fraction: number): SkyLights {
  const lights = rawLightsAt(look, fraction);
  // Worked out each time: a look being blended toward another changes in place.
  const midnight = rawLightsAt(look, 0), moonHeight = height(midnight.body.toLight);
  const atMidnight = groundLight(midnight, moonHeight);
  const short = luminance(atMidnight) - luminance(groundLight(lights, moonHeight));
  const base = lights.skyLight.intensity * luminance(lights.skyLight.diffuse);
  let lift = short > 0 && base > 0 ? 1 + short / base : 1;
  if (look.floor && base > 0) {
    for (const share of SEEN_SHARES) {
      lift = seenLift(look.floor, look.grade.exposure * share, lights, atMidnight, moonHeight, lift);
    }
  }
  lift = Math.min(lift, shadowedLift(lights));
  if (lift > 1) {
    lights.ambient.scaleInPlace(lift);
    lights.skyLight.intensity *= lift;
  }
  return lights;
}
