/** What a hair layer's codes mean: 0 is clear, 1 to 6 a ramp's tones (look/palette.ts), then what isn't hair. */

/** Bare skin right under the hair, a tone darker whatever colour the hair is. */
export const SHADE_CODE = 7;
export const TIE_CODES = { dark: 8, light: 9 } as const;

export const HAIR_SHADE = "#f0aa96";
/** The ponytail's tie: red, but linen on hair it would be lost in. */
export const TIE = { dark: "#6e2234", light: "#c43e3c" } as const;
export const LINEN_TIE = { dark: "#886868", light: "#f6e8ce" } as const;
