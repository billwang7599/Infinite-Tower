/**
 * The cel look's numbers and colour maths, with no Babylon: the light's bands, the rim, the outline's tone and width,
 * and the metals. The shaders in `toon/` are written from these same numbers.
 */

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

/** Worn steel takes a dull, broad highlight; clean metal a brighter, tighter one. Neither reflects like chrome. */
export type Metal = "worn" | "clean";
export const METALS: Record<Metal, { glossiness: number; highlight: number; tint: number }> = {
  worn: { glossiness: 14, highlight: 0.3, tint: 0.55 },
  clean: { glossiness: 48, highlight: 0.62, tint: 0.3 },
};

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
