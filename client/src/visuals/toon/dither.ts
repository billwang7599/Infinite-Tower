/**
 * Screen-door see-through: a fighter faded out of the view's way (or dissolving) stays opaque and leaves out pixels in
 * a fixed 4x4 ordered (Bayer) pattern, as many as it's faded. One surface, drawn whole where drawn: no inner parts
 * showing through each other, no sorting, and it casts its shadow by the same share (sky.ts).
 */

/** The 4x4 ordered matrix, row by row: the step at which each pixel of the tile is first drawn. */
export const BAYER4: readonly number[] = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

/** A 2x2 ordered step: (0,0) 0, (1,0) 2, (0,1) 3, (1,1) 1. */
const step2 = (x: number, y: number): number => (2 * x + 3 * y) % 4;

/** The tile's step at pixel (x, y), as the shader sums it: a 2x2 within each cell of a 2x2. */
export function bayerStep(x: number, y: number): number {
  const ix = ((Math.floor(x) % 4) + 4) % 4, iy = ((Math.floor(y) % 4) + 4) % 4;
  return 4 * step2(ix % 2, iy % 2) + step2(ix >> 1, iy >> 1);
}

/** The share a fighter must be shown at for pixel (x, y) to be drawn (strictly above it). */
export const ditherThreshold = (x: number, y: number): number => (bayerStep(x, y) + 0.5) / 16;

/** Whether pixel (x, y) of a fighter shown at `shown` (1 whole, 0 gone) is drawn. */
export const ditherDrawn = (shown: number, x: number, y: number): boolean => shown > ditherThreshold(x, y);

/**
 * A mesh whose `visibility` is this plus how whole it is (your own head, battle/seeThrough.ts) is blended at that share
 * instead, by a draw that has already laid its depth down: smooth, but still one surface with nothing inside showing.
 * Carried in `visibility`, so it takes no shader of its own to compile mid-fight. Exactly this: only its depth, none of
 * its colour.
 */
export const BLENDED = 2;

/** What shows through a blended part greys it (navy hair over warm stone), so it's this much purer for all it lets
 * through; a light one (skin) holds its own and would burn orange. */
export const BLENDED_CHROMA = 6;

/**
 * This plus how whole it is: blended too, but going evenly all the way from whole to nothing. A foe in the view's way
 * (your body has to show through it, and at the lens it goes altogether) rather than your own head, which stays.
 */
export const BLENDED_EVENLY = 4;

/**
 * The same in GLSL, before the colour is written: `visibility` is the mesh's own (Babylon's), so each fighter dithers
 * by its own fade though its materials are shared. Drawn pixels are opaque.
 */
const ditherGlsl = (blended: string, evenly: string): string => `if (visibility >= ${BLENDED_EVENLY.toFixed(1)}) {
  float shown = visibility - ${BLENDED_EVENLY.toFixed(1)};
  color.a = ${evenly};
} else if (visibility >= ${BLENDED.toFixed(1)}) {
  float shown = visibility - ${BLENDED.toFixed(1)};
  color.a = shown > 0.0 ? ${blended} : 0.0;
  float ditherLuma = dot(color.rgb, vec3(0.299, 0.587, 0.114));
  float purer = ${BLENDED_CHROMA.toFixed(1)} * (1.0 - color.a) * (1.0 - smoothstep(0.1, 0.5, ditherLuma));
  color.rgb = max(vec3(0.0), mix(vec3(ditherLuma), color.rgb, 1.0 + purer));
} else if (visibility < 1.0) {
  vec2 ditherP = mod(floor(gl_FragCoord.xy), 4.0);
  vec2 ditherLo = mod(ditherP, 2.0), ditherHi = floor(ditherP * 0.5);
  float ditherStep = 4.0 * mod(2.0 * ditherLo.x + 3.0 * ditherLo.y, 4.0) + mod(2.0 * ditherHi.x + 3.0 * ditherHi.y, 4.0);
  if (visibility <= (ditherStep + 0.5) / 16.0) discard;
  color.a = 1.0;
}`;
/** How edge-on a surface is to the eye, 0 to 1. */
const RIM = "pow(1.0 - clamp(abs(dot(normalW, viewDirectionW)), 0.0, 1.0), 1.5)";
/** Blended, a surface is clearest where it faces the eye and closes up towards its edge, so its shape and colour hold. */
export const DITHER_GLSL = ditherGlsl(`mix(shown, 1.0, 0.3 + 0.5 * ${RIM})`, `shown + 0.7 * shown * (1.0 - shown) * ${RIM}`);
/** Its ink outline keeps more of itself than what it's round. */
export const DITHER_OUTLINE_GLSL = ditherGlsl("mix(shown, 1.0, 0.5)", "shown + 0.7 * shown * (1.0 - shown)");

/**
 * A fighter's unlit part (an eye) leaves out every pixel while its body is faded at all: a lone bright part dithered
 * reads as a whole spot, floating where the faded body is. Blended with the rest of a body it stays part of it.
 */
export const DITHER_PLAIN_GLSL = `if (visibility >= ${BLENDED_EVENLY.toFixed(1)}) color.a = visibility - ${BLENDED_EVENLY.toFixed(1)};
else if (visibility != 1.0) discard;`;
