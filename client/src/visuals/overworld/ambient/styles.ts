/** How each ambient effect looks and moves (motes.ts). Colours over 1 glow through the bloom. */
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { AirKind } from "./air.js";
import type { MoteStyle } from "./motes.js";

const c = (r: number, g: number, b: number) => new Color3(r, g, b);
const NEAR_FADE: [number, number] = [38, 52];

/** Light pools multiply the ground by 1 + colour (motes.ts `light`), so grass, stone and paving keep their look. */
/** Deep orange, little green: a dim ring of it over moonlit ground reads warm, never yellow-green. */
export const FIRE_POOL: MoteStyle = {
  mode: "flat", shape: "pool", add: true, light: true, size: [8, 8], colorA: c(1.62, 0.6, 0.16), colorB: c(1.62, 0.6, 0.16),
  flicker: 0.16, fade: NEAR_FADE,
};
/** A faint added warmth under each pool, so dark night ground warms up too; same falloff, so no rim. */
export const FIRE_WARMTH: MoteStyle = { ...FIRE_POOL, light: false, colorA: c(0.17, 0.055, 0.008), colorB: c(0.17, 0.055, 0.008) };
export const EMBERS: MoteStyle = {
  mode: "emit", shape: "spark", add: true, size: [0.09, 0.04], colorA: c(3.2, 1.55, 0.45), colorB: c(1.5, 0.35, 0.08),
  life: 2.1, rise: 0.9, spread: 0.22, wind: 0.32, wobble: 0.38, fade: NEAR_FADE,
};
/** Its colour is scaled by the light (darker at night) as the hours pass. */
export const SMOKE: MoteStyle = {
  mode: "emit", shape: "puff", add: false, size: [0.12, 0.75], colorA: c(0.5, 0.48, 0.47), colorB: c(0.62, 0.62, 0.65),
  life: 7, rise: 0.38, spread: 0.03, wind: 0.42, wobble: 0.12, fade: NEAR_FADE,
};

export const LAMP_HALO: MoteStyle = {
  mode: "still", shape: "glow", add: true, size: [1.5, 1.5], colorA: c(1.25, 0.8, 0.36), colorB: c(1.25, 0.8, 0.36),
  flicker: 0.05, fade: NEAR_FADE,
};
export const LAMP_POOL: MoteStyle = {
  mode: "flat", shape: "pool", add: true, light: true, size: [7.5, 7.5], colorA: c(1.2, 0.8, 0.4), colorB: c(1.2, 0.8, 0.4),
  flicker: 0.04, fade: NEAR_FADE,
};
export const LAMP_WARMTH: MoteStyle = { ...LAMP_POOL, light: false, colorA: c(0.15, 0.095, 0.04), colorB: c(0.15, 0.095, 0.04) };
export const FORGE_HALO: MoteStyle = {
  mode: "still", shape: "glow", add: true, size: [1.8, 1.8], colorA: c(1.5, 0.6, 0.18), colorB: c(1.5, 0.6, 0.18),
  flicker: 0.22, fade: NEAR_FADE,
};
export const FORGE_EMBERS: MoteStyle = { ...EMBERS, life: 1.5, rise: 1.2, spread: 0.35, size: [0.07, 0.03] };

export const PAD_MOTES: MoteStyle = {
  mode: "emit", shape: "glow", add: true, size: [0.16, 0.06], colorA: c(0.75, 1.05, 1.3), colorB: c(1.25, 1.05, 0.6),
  life: 4.5, rise: 0.32, spread: 0.8, wind: 0.04, wobble: 0.25, fade: NEAR_FADE,
};
export const PAD_FLOURISH: MoteStyle = {
  mode: "burst", shape: "spark", add: true, size: [0.12, 0.05], colorA: c(1.6, 1.8, 2.1), colorB: c(1.8, 1.4, 0.7),
  life: 1.4, rise: 1.7, spread: 0.6, wind: 0, wobble: 0.5, fade: NEAR_FADE,
};

export const DUST_STEP: MoteStyle = {
  mode: "emit", shape: "puff", add: false, size: [0.14, 0.42], colorA: c(0.72, 0.66, 0.56), colorB: c(0.8, 0.76, 0.7),
  life: 0.7, rise: 0.25, spread: 0.15, wind: 0.2, wobble: 0.1, fade: NEAR_FADE,
};

/** The share of the tier's air motes each kind gets, and its look. */
export const AIR: Record<AirKind, { share: number; alpha: number; style: MoteStyle }> = {
  fireflies: {
    share: 0.45, alpha: 1,
    style: {
      mode: "wrap", shape: "spark", add: true, size: [0.1, 0.1], colorA: c(1.5, 2.1, 0.55), colorB: c(1.1, 2.0, 0.9),
      bySeed: true, box: [28, 1.6, 28], yFrom: 0.35, wind: 0.04, wobble: 1.3, blink: 1.25, fade: [40, 55],
    },
  },
  pollen: {
    share: 0.5, alpha: 0.75,
    style: {
      mode: "wrap", shape: "glow", add: false, size: [0.05, 0.16], colorA: c(1, 0.96, 0.78), colorB: c(1, 1, 0.96),
      box: [28, 3.2, 28], yFrom: 0.2, rise: 0.06, wind: 0.7, wobble: 0.8, fade: [40, 55],
    },
  },
  leaves: {
    share: 0.3, alpha: 0.95,
    style: {
      mode: "wrap", shape: "leaf", add: false, size: [0.17, 0.17], colorA: c(0.62, 0.44, 0.16), colorB: c(0.34, 0.5, 0.2),
      bySeed: true, box: [28, 5, 28], yFrom: 0, rise: -0.45, wind: 0.9, wobble: 1.0, spin: 3, fade: [40, 55],
    },
  },
  dust: {
    share: 0.4, alpha: 0.22,
    style: {
      mode: "wrap", shape: "puff", add: false, size: [0.25, 0.7], colorA: c(0.8, 0.74, 0.64), colorB: c(0.86, 0.82, 0.74),
      box: [28, 2.2, 28], yFrom: 0.1, rise: 0.1, wind: 0.9, wobble: 0.6, fade: [40, 55],
    },
  },
  // Off: even faint, large wisps read as pale patches on the ground; n2-light's low mist covers Mistwood instead.
  mist: {
    share: 0, alpha: 0.14,
    style: {
      mode: "wrap", shape: "puff", add: false, size: [3.5, 6.5], colorA: c(0.72, 0.78, 0.8), colorB: c(0.6, 0.68, 0.72),
      box: [32, 0.5, 32], yFrom: 0.15, wind: 0.22, wobble: 1.6, lie: true, fade: [40, 55],
    },
  },
};
