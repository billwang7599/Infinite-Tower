/**
 * The world's one palette (the redesign's style sheet): every colour the overworld's ground, buildings, props and
 * models are painted in comes from these ramps, each a light, a mid and a shade tone before lighting. Inside one
 * surface tones stay within a ramp; contrast is for silhouettes, edges and the characters.
 */
export interface Ramp { light: string; mid: string; shade: string }

const ramp = (light: string, mid: string, shade: string): Ramp => ({ light, mid, shade });

export const RAMPS = {
  // A cream limestone: its lit tones only a little warm (a buffer stone in the warm noon sun drew the city peach), its
  // shade tones warmer, or the cool sky drew them lilac.
  paleStone: ramp("#d7cdba", "#beb29c", "#978b7d"),
  castleStone: ramp("#c3bcb6", "#a19a99", "#777380"),
  // Kerbs and dark marble laid in pale paving: greys that lean as warm as it does, or the cool shade light and the tone
  // mapper's toe draw them violet at dusk and royal blue at night (test: stoneHue).
  kerbStone: ramp("#bcb19e", "#a39988", "#85796a"),
  darkMarble: ramp("#afa493", "#968c7c", "#756b5d"),
  // The Castle Ward's walls and gates: a warm light stone, so its shade reads grey-blue under the sky, not lilac.
  castleWall: ramp("#c5bbaa", "#a69a89", "#7d7064"),
  wildStone: ramp("#b9b3a4", "#969183", "#6c6b6a"),
  plaster: ramp("#ecdfc4", "#d8c6a4", "#b09c82"),
  brick: ramp("#c98263", "#ad664c", "#824b42"),
  slateTeal: ramp("#6d9c92", "#4f7f79", "#3a5f63"),
  slateBlue: ramp("#7189a8", "#526a8a", "#3d4f6c"),
  wood: ramp("#b48860", "#8d6545", "#644736"),
  iron: ramp("#6d5f59", "#4d4444", "#37333a"),
  grass: ramp("#93b85c", "#6d9a4b", "#477347"),
  leaves: ramp("#9cc05a", "#70a04a", "#467646"),
  pine: ramp("#6a9a62", "#4a7a55", "#335a4b"),
  autumn: ramp("#e0bb5c", "#c5943f", "#936636"),
  earth: ramp("#c4a27a", "#a6835e", "#7d6250"),
  water: ramp("#7cc0bd", "#3f93a3", "#265f80"),
  clothRed: ramp("#bd4f4a", "#96343c", "#682735"),
  clothBlue: ramp("#5b7fae", "#3f5d8a", "#2f4670"),
  gold: ramp("#e6c06c", "#c4953f", "#8d672f"),
  bronze: ramp("#d0a466", "#9a7044", "#583e2e"),
} as const satisfies Record<string, Ramp>;

export type RampName = keyof typeof RAMPS;

/** A colour as 0-1 channels. */
export type Rgb = readonly [number, number, number];

const cache = new Map<string, Rgb>();

export function rgbOf(hex: string): Rgb {
  let c = cache.get(hex);
  if (!c) {
    const h = hex.replace("#", "");
    c = [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
    cache.set(hex, c);
  }
  return c;
}

export const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb =>
  [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export const scaleRgb = (a: Rgb, k: number): Rgb => [a[0] * k, a[1] * k, a[2] * k];

/**
 * A tone along a ramp: -1 its shade, 0 its mid, 1 its light, smoothly between (and a little past either end, kept in
 * the ramp's own hue).
 */
export function tone(r: Ramp, t: number): Rgb {
  // Painting asks at every point, for the same ramp many times running, so the last one's tones are kept read.
  if (r !== lastRamp) { lastRamp = r; light = rgbOf(r.light); mid = rgbOf(r.mid); shade = rgbOf(r.shade); }
  return t >= 0 ? mixRgb(mid, light, t) : mixRgb(mid, shade, -t);
}
let lastRamp: Ramp | null = null, light: Rgb = [0, 0, 0], mid = light, shade = light;

export const hexOf = (c: Rgb): string =>
  `#${c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0")).join("")}`;

/** A ramp `k` of the way from `a` to `b`, tone by tone: a stone between two quarries'. */
export const blendRamp = (a: Ramp, b: Ramp, k: number): Ramp => ({
  light: hexOf(mixRgb(rgbOf(a.light), rgbOf(b.light), k)),
  mid: hexOf(mixRgb(rgbOf(a.mid), rgbOf(b.mid), k)),
  shade: hexOf(mixRgb(rgbOf(a.shade), rgbOf(b.shade), k)),
});

/** A ramp's tone as hex, for code that takes CSS colours. */
export const toneHex = (r: Ramp, t: number): string => hexOf(tone(r, t));
