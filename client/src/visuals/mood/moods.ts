/**
 * The world's moods: each is a whole look of light, sky, fog and colour grade that a region or an arena picks by
 * name. The world isn't one tone (ART.md): bright, warm places sit beside grim, muted ones, so a new floor or place
 * picks the mood it needs, or adds one here. Light is always a warm key (the sun) over a cool fill (the sky).
 */
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { LOOMSEND_MOOD } from "../regions/loomsend/mood.js";
import { MERE_MOOD } from "../regions/mere/mood.js";
import { MOOR_MOOD } from "../regions/moor/mood.js";
import { ORCHARD_MOOD } from "../regions/orchard/mood.js";
import type { SkyLook } from "../sky/sky.js";

export const MOOD_NAMES = ["meadow", "hearth", "gloam", "dust", "amber", "glass", "heath", "pale"] as const;
export type MoodName = (typeof MOOD_NAMES)[number];

const rgb = (r: number, g: number, b: number) => new Color3(r, g, b);

export const MOODS: Record<MoodName, SkyLook> = {
  // Bright: an open summer day, clear air, sunlit greens and a high blue sky.
  meadow: {
    sky: rgb(0.56, 0.66, 0.8),
    fogDensity: 0.011,
    ambient: rgb(0.25, 0.28, 0.35),
    skyLight: { color: rgb(0.6, 0.72, 1), ground: rgb(0.36, 0.31, 0.22), intensity: 0.56 },
    sun: { color: rgb(1, 0.92, 0.78), intensity: 2.15 },
    // A night light less blue than the world's: the mood's blue sky by the night's blue, and the blue moon, drew rocks and
    // bark royal blue. The air too: the pale day sky by the night's blue drew the sky and the far band royal blue,
    // beside the ruins' and the quarry's grey-blue nights. Dimmer than the city's night:
    // the grass reflects next to no blue, and under the old bright moon the field at midnight drew as bright as its
    // dusk, a green day. Its fights keep the old brighter night, so foes stay readable.
    moon: { color: rgb(0.68, 0.72, 0.9), intensity: 0.75, nightFill: 1.05, skyTint: rgb(1.3, 1, 0.6),
      airTint: rgb(1.22, 1.04, 0.66), fight: { intensity: 1.2, nightFill: 1.8 } },
    grade: {
      exposure: 1.14, contrast: 1.12,
      global: { hue: 45, density: 3, saturation: 10 },
      shadows: { hue: 215, density: 30, saturation: 10 },
      highlights: { hue: 48, density: 10, saturation: 4 },
      vignette: 1.1,
    },
    noon: 2.35,
  },
  // Bright and warm: a city of pale stone in the late sun, gold in the lights, blue in the shade.
  hearth: {
    sky: rgb(0.7, 0.72, 0.82),
    fogDensity: 0.008,
    ambient: rgb(0.38, 0.36, 0.4),
    skyLight: { color: rgb(0.66, 0.72, 0.96), ground: rgb(0.44, 0.36, 0.28), intensity: 0.6 },
    // Near white at noon: a gold noon sun made the pale marble olive, the paving peach and the grass muddy; the gold is
    // the low sun's.
    sun: { color: rgb(0.98, 0.97, 0.955), intensity: 1.95 },
    // A greyer night than the wilds': under the world's blue moonlight its pale paving glowed royal blue.
    moon: { color: rgb(0.84, 0.86, 0.93), intensity: 0.85, nightFill: 1.12, skyTint: rgb(1.4, 1.18, 0.8), airTint: rgb(1.2, 1.06, 0.68) },
    grade: {
      exposure: 1.04, contrast: 1.12,
      global: { hue: 40, density: 3, saturation: 6 },
      shadows: { hue: 215, density: 26, saturation: 6 },
      highlights: { hue: 42, density: 10, saturation: 4 },
      vignette: 1.3,
    },
    noon: 1.65,
    midnight: 1.35,
  },
  // Dark: an old wet wood under grey cloud, colour drained to moss and slate, the air thick. Moody, never murky: a
  // soft cool fill and a lifted exposure keep you, foes, paths and piles readable, by day and under its dimmer moon.
  gloam: {
    sky: rgb(0.22, 0.27, 0.28),
    fogDensity: 0.032,
    ambient: rgb(0.2, 0.24, 0.25),
    skyLight: { color: rgb(0.42, 0.58, 0.62), ground: rgb(0.16, 0.17, 0.13), intensity: 0.6 },
    sun: { color: rgb(0.86, 0.8, 0.68), intensity: 1.1 },
    // A greyer moon and night sky than the world's blue: the wood's day sky is teal already, and darkened by the night's
    // blue too it drew the brown paths violet and maroon and the pad royal blue.
    // Its fights keep the old moon's strength.
    moon: { color: rgb(0.7, 0.78, 0.9), intensity: 0.8, nightFill: 1.1, skyTint: rgb(1.3, 1, 0.72), airTint: rgb(1.2, 1.06, 0.8),
      fight: { intensity: 0.85, nightFill: 1.1 } },
    grade: {
      exposure: 1.12, contrast: 1.12,
      global: { hue: 170, density: 10, saturation: -24 },
      shadows: { hue: 195, density: 30, saturation: 0 },
      highlights: { hue: 55, density: 12, saturation: -10 },
      vignette: 1.7,
    },
    noon: 2,
    // Away from the fire its midnight hid the foes; its light stays the world's dimmest.
    midnight: 3,
  },
  // Warm and dry: sunlit stone under a pale, clear sky, a little dust in the air; the warmth is the sun's, not a haze.
  dust: {
    sky: rgb(0.64, 0.7, 0.8),
    fogDensity: 0.018,
    ambient: rgb(0.3, 0.29, 0.29),
    skyLight: { color: rgb(0.7, 0.7, 0.78), ground: rgb(0.46, 0.4, 0.31), intensity: 0.52 },
    // A calmer low sun than the world's, which drew the walls it grazes at dawn rust-orange.
    sun: { color: rgb(1, 0.84, 0.64), intensity: 1.85, leastShare: 0.75 },
    // A grey-blue moon and night sky: with no warm grade over everything any more, the wilds' blue moon and the pale day
    // sky darkened by the night's blue turned the stone, the ruins and the air royal blue.
    moon: { color: rgb(0.72, 0.77, 0.92), intensity: 0.95, nightFill: 1.35, skyTint: rgb(1.3, 1.12, 0.76),
      airTint: rgb(1.15, 1, 0.64), fight: { intensity: 1.2, nightFill: 1.35 } },
    grade: {
      exposure: 1, contrast: 1.16,
      global: { hue: 38, density: 5, saturation: 2 },
      shadows: { hue: 215, density: 28, saturation: 4 },
      highlights: { hue: 40, density: 12, saturation: 0 },
      // Lighter than it was (1.8): the frame's lower half, the floor, was darkened about 15% before the tone mapper,
      // whose toe takes the blue out of a darkened warm colour first, so the quarry's sandstone read olive at noon.
      vignette: 1.2,
    },
    noon: 1.7,
    midnight: 1.3,
  },
  amber: ORCHARD_MOOD,
  glass: MERE_MOOD,
  heath: MOOR_MOOD,
  pale: LOOMSEND_MOOD,
};
