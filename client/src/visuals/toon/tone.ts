/**
 * The cel look's numbers and colour maths, with no Babylon: the light's bands, the rim, the outline's tone and width,
 * and the metals. The shaders in `toon/` are written from these same numbers.
 */
import { capScale } from "./cap.js";

export interface Rgb { r: number; g: number; b: number }
export interface Hsv { h: number; s: number; v: number }

/**
 * The light on a surface, as a share of full light (the scene's sun and sky straight on), drawn in flat bands:
 * `levels` from the shade up, changing at `thresholds` over a soft edge `softness` either side. A rim lights edges
 * seen side-on (1 − n·v from `rimFrom` to `rimTo`), at `rimStrength` of full light. A highlight is one flat spot,
 * where the specular light passes `specAt` of full light.
 */
export const TOON = {
  levels: [0.42, 0.74, 1],
  thresholds: [0.24, 0.58],
  softness: 0.045,
  rimFrom: 0.62,
  rimTo: 0.86,
  rimStrength: 0.4,
  specAt: 0.5,
  specSoftness: 0.08,
} as const;

/**
 * How a fighter takes the scene's full light: rolled off (f / (1 + f / `rollOffAt`)), so the noon sun (about 2.7× a
 * plain light) draws a fighter's colours about as bright as the ramps say, not all pushed up to the cap, where a dark
 * hide and a pale one looked alike; dim light (dusk, night) is left nearly as it is.
 */
export const FIGHTER_LIGHT = { rollOffAt: 3.2, hueShare: 0.25, hueReach: 0.06 } as const;

/** × a fighter's light for the scene's full light `full`. */
export const fighterGain = (full: number): number => 1 / (1 + Math.max(0, full) / FIGHTER_LIGHT.rollOffAt);

/**
 * The light's hue on a fighter (`hue`: the light at luminance 1). A floor's or wall's material clamps its light at 1
 * per channel, so a bright sun or lifted moon reaches the world nearly white, but the cel light kept the full hue, and a
 * fighter took the light's colour far more than the world round it (the slate Warden baby blue under the moon, the brown
 * boar orange in the morning). So only `hueShare` of the hue's lean from white is kept, and no channel leans further
 * than `hueReach`: a tint of the light, every fighter keeping its own colour. Its luminance stays 1, so brightness
 * doesn't change.
 */
export function fighterLightHue(hue: Rgb): Rgb {
  const far = Math.max(Math.abs(hue.r - 1), Math.abs(hue.g - 1), Math.abs(hue.b - 1));
  const k = Math.min(FIGHTER_LIGHT.hueShare, FIGHTER_LIGHT.hueReach / Math.max(far, 1e-6));
  return { r: 1 + (hue.r - 1) * k, g: 1 + (hue.g - 1) * k, b: 1 + (hue.b - 1) * k };
}

/** A fighter's colour `base` where the light `light` falls straight on it, fully lit, as the cel shader draws it. */
export function fighterLit(base: Rgb, light: Rgb): Rgb {
  const full = Math.max(0.2126 * light.r + 0.7152 * light.g + 0.0722 * light.b, 1e-3);
  const hue = fighterLightHue({ r: light.r / full, g: light.g / full, b: light.b / full });
  const k = full * fighterGain(full) * TOON.levels[TOON.levels.length - 1]!;
  const lit = { r: base.r * hue.r * k, g: base.g * hue.g * k, b: base.b * hue.b * k };
  const scale = capScale(Math.max(lit.r, lit.g, lit.b));
  return { r: lit.r * scale, g: lit.g * scale, b: lit.b * scale };
}

/**
 * The outline: `widthPxAt720` screen pixels on a 720-line canvas (never under one pixel block), full width up to
 * `fullUntilM` from the eye, then thinner as 1 / depth down to `farShare`; pixelated, at least `blockShare` of a block. Its value is `minValue` plus `valueShare`
 * of the colour's own (at most `maxValue`); a near-grey (saturation under `greyBelow`) takes the cool `ink` hue.
 */
export const OUTLINE = {
  widthPxAt720: 1.7,
  blockShare: 1.2,
  fullUntilM: 3,
  farShare: 0.55,
  minValue: 0.07,
  valueShare: 0.2,
  maxValue: 0.27,
  saturationGain: 1.15,
  saturationAdd: 0.12,
  greyBelow: 0.1,
  ink: { h: 0.62, s: 0.3 },
} as const;

/**
 * Worn steel takes a dull, broad highlight; clean metal a brighter, tighter one. Neither reflects like chrome: each
 * mirrors only a sky over a ground (MIRROR), `mirror` of the way.
 */
export type Metal = "worn" | "clean";
export const METALS: Record<Metal, { glossiness: number; highlight: number; tint: number; mirror: number }> = {
  worn: { glossiness: 14, highlight: 0.3, tint: 0.55, mirror: 0.4 },
  clean: { glossiness: 48, highlight: 0.62, tint: 0.3, mirror: 0.7 },
};

/**
 * What metal mirrors: a sky over a ground, split at a hard horizon (the reflected ray's height, ± `horizonSoftness`).
 * The ground is `ground` of full brightness; just over the horizon a pale band `glint` brighter, from `glintFrom` to
 * `glintTo` up, the light a flat blade catches as it turns through it.
 */
export const MIRROR = {
  ground: 0.5,
  horizonSoftness: 0.03,
  glint: 0.3,
  glintFrom: 0.08,
  glintTo: 0.32,
  glintSoftness: 0.03,
} as const;

/** × a surface's colour, for metal reflecting toward height `reflectY` (−1 straight down, 1 straight up). */
export function mirrorShare(reflectY: number, metal: Metal | null): number {
  if (!metal) return 1;
  const m = MIRROR, soft = m.glintSoftness;
  const sky = m.ground + (1 - m.ground) * smoothstep(-m.horizonSoftness, m.horizonSoftness, reflectY);
  const glint = smoothstep(m.glintFrom - soft, m.glintFrom + soft, reflectY)
    * (1 - smoothstep(m.glintTo - soft, m.glintTo + soft, reflectY));
  return 1 + (sky * (1 + m.glint * glint) - 1) * METALS[metal].mirror;
}

/** How far a palette's shadow hue may pull any channel from white. */
const SHADE_REACH = 0.4;

/**
 * The shade side's tint from a palette: the hue of its drop from `base` to `shadow` (a skin's shadow leans red),
 * at full brightness, as the light's bands already darken it. Without a shadow tone, no tint.
 */
export function shadeTint(base: Rgb, shadow?: Rgb): Rgb {
  if (!shadow) return { r: 1, g: 1, b: 1 };
  const ratio = (s: number, b: number) => s / Math.max(b, 1e-3);
  const raw = { r: ratio(shadow.r, base.r), g: ratio(shadow.g, base.g), b: ratio(shadow.b, base.b) };
  const l = 0.2126 * raw.r + 0.7152 * raw.g + 0.0722 * raw.b || 1;
  // Its hue at luma 1, pulled toward white only as far as SHADE_REACH lets the farthest channel go.
  const hue = { r: raw.r / l, g: raw.g / l, b: raw.b / l };
  const far = Math.max(Math.abs(hue.r - 1), Math.abs(hue.g - 1), Math.abs(hue.b - 1));
  const k = far > SHADE_REACH ? SHADE_REACH / far : 1;
  return { r: 1 + (hue.r - 1) * k, g: 1 + (hue.g - 1) * k, b: 1 + (hue.b - 1) * k };
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** How bright a surface is drawn (a share of full light) for the light `t` it gets (a share of full light). */
export function bandShare(t: number): number {
  const { levels, thresholds, softness } = TOON;
  let b = levels[0];
  for (let i = 0; i < thresholds.length; i++) {
    b += (levels[i + 1]! - levels[i]!) * smoothstep(thresholds[i]! - softness, thresholds[i]! + softness, t);
  }
  return b;
}

/** How much rim light an edge takes, for n·v (1 facing the eye, 0 side-on). */
export const rimShare = (nDotV: number): number => smoothstep(TOON.rimFrom, TOON.rimTo, 1 - nDotV);

export function toHsv({ r, g, b }: Rgb): Hsv {
  const v = Math.max(r, g, b), d = v - Math.min(r, g, b);
  const s = v === 0 ? 0 : d / v;
  let h = 0;
  if (d > 0) {
    h = v === r ? (g - b) / d + (g < b ? 6 : 0) : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  return { h, s, v };
}

export function fromHsv({ h, s, v }: Hsv): Rgb {
  const f = (n: number) => {
    const k = (n + h * 6) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return { r: f(5), g: f(3), b: f(1) };
}

/** The outline's colour: the darkest tone of the material's own colour, never black. */
export function outlineTone(base: Rgb): Rgb {
  const { h, s, v } = toHsv(base), o = OUTLINE;
  const grey = s < o.greyBelow;
  return fromHsv({
    h: grey ? o.ink.h : h,
    s: grey ? o.ink.s : clamp01(s * o.saturationGain + o.saturationAdd),
    v: Math.min(o.maxValue, o.minValue + o.valueShare * v),
  });
}

/** The outline's width in render pixels, on a canvas `heightPx` high. */
export const outlineWidthPx = (heightPx: number): number => Math.max(1, (OUTLINE.widthPxAt720 * heightPx) / 720);

/** The least the outline is wide at any depth, `blockPx` the arena's pixel block (1 when it isn't pixelated). */
export const outlineLeastPx = (blockPx: number): number => (blockPx > 1 ? blockPx * OUTLINE.blockShare : 1);

/** × the outline's width at `depthM` from the eye. */
export const outlineDepthScale = (depthM: number): number =>
  Math.min(1, Math.max(OUTLINE.farShare, OUTLINE.fullUntilM / Math.max(depthM, 1e-6)));

/** A metal's specular colour: its highlight, tinted toward its own colour by `tint`. */
export function metalSpecular(base: Rgb, metal: Metal): Rgb {
  const { highlight, tint } = METALS[metal];
  const mix = (c: number) => highlight * (1 - tint + tint * c);
  return { r: mix(base.r), g: mix(base.g), b: mix(base.b) };
}
