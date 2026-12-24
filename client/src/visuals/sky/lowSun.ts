import { smoothstep } from "@infinite-tower/shared";

/**
 * The sun's shadows by its height. At full height shade keeps only the cool sky's light (darkness 0.1: light and
 * shadow read as two clear shapes, warm on cool). As the sun nears the horizon its light is soft and the sky's fills
 * in, so its shadows lighten: the very long ones a low sun throws across a field from far trees read as an evening
 * wash, not dark bars. `from`, `to`: the sun's height (a sine) where the lightening ends and starts.
 */
export const LOW_SUN = { shade: 0.1, lowShade: 0.55, from: 0.08, to: 0.32 };

/** The sun's shadow darkness (Babylon's: 0 black, 1 none) at `sunHeight` (the sine of its elevation). */
export const sunShadowDarkness = (sunHeight: number): number =>
  LOW_SUN.lowShade + (LOW_SUN.shade - LOW_SUN.lowShade) * smoothstep(LOW_SUN.from, LOW_SUN.to, sunHeight);

/** The overworld's shadow offset along a surface's normal, by the sun's or moon's height (`from` to `to`): under a low
 * light a shadow map's texel slants far over flat ground, and the ground shaded itself in faint diagonal stripes. It
 * shrinks what casts, so it comes in only under a light lower than the midnight moon: by moonlight it ate the thin
 * posts of Highmere's lamps, and their lanterns' shadows lay loose on the paving. */
const OFFSET = { high: 0.02, low: 0.1, from: 0.08, to: 0.42 };

export const shadowOffset = (lightHeight: number): number =>
  OFFSET.low + (OFFSET.high - OFFSET.low) * smoothstep(OFFSET.from, OFFSET.to, lightHeight);
