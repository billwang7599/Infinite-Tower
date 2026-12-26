/**
 * Each mood's clouds. A place's look is a mood or a blend of two (walking between places eases one into the next),
 * so its clouds are the same blend of the moods' clouds: the blend's weights are found back from the look itself.
 */
import type { SkyLook } from "./sky.js";
import { LOOMSEND_CLOUDS } from "../regions/loomsend/mood.js";
import { MERE_CLOUDS } from "../regions/mere/mood.js";
import { MOOR_CLOUDS } from "../regions/moor/mood.js";
import { ORCHARD_CLOUDS } from "../regions/orchard/mood.js";
import { MOOD_NAMES, MOODS, type MoodName } from "../mood/moods.js";

type Rgb = readonly [number, number, number];

/**
 * `cover`: the share of the sky clouded; `baseM`/`thicknessM`: the layer's floor and depth; `density`: how much light a
 * metre of cloud stops; `lit`: × the sun's colour on its sunny side; `shade`: its underside, × the sky's colour;
 * `shadow`: how much a cloud's shadow darkens the ground at noon.
 */
export interface CloudLook {
  cover: number;
  baseM: number;
  thicknessM: number;
  density: number;
  lit: Rgb;
  shade: Rgb;
  shadow: number;
}

export const CLOUD_LOOKS: Record<MoodName, CloudLook> = {
  // A clear summer meadow: fair-weather heaps, bright tops, high and few.
  meadow: { cover: 0.46, baseM: 420, thicknessM: 300, density: 0.05, lit: [1.05, 1.02, 0.98], shade: [0.62, 0.68, 0.82],
    shadow: 0.4 },
  // The city: fair-weather heaps like the meadow's, a little fewer and a touch warmer.
  hearth: { cover: 0.42, baseM: 440, thicknessM: 280, density: 0.05, lit: [1.04, 1.0, 1.0], shade: [0.62, 0.64, 0.76],
    shadow: 0.22 },
  // The Mistwood: thick, low grey cover with few gaps.
  gloam: { cover: 0.86, baseM: 240, thicknessM: 260, density: 0.07, lit: [0.78, 0.82, 0.82], shade: [0.5, 0.55, 0.56],
    shadow: 0.18 },
  // The quarry: dusty banks, cream in the sun (the dust's colour is in its air and its sun, so clouds lean cool to stay
  // clouds), grey beneath.
  dust: { cover: 0.55, baseM: 380, thicknessM: 260, density: 0.045, lit: [1.0, 1.02, 1.04], shade: [0.86, 0.9, 1.04],
    shadow: 0.28 },
  amber: ORCHARD_CLOUDS,
  glass: MERE_CLOUDS,
  heath: MOOR_CLOUDS,
  pale: LOOMSEND_CLOUDS,
};

const features = (l: SkyLook): number[] => [
  l.sky.r, l.sky.g, l.sky.b, l.ambient.r, l.ambient.g, l.ambient.b, l.skyLight.color.r, l.skyLight.color.g,
  l.skyLight.color.b, l.fogDensity * 20, l.sun.intensity / 2, l.grade.exposure, l.grade.global.saturation / 30,
  l.grade.vignette / 2,
];

const MOOD_FEATURES = MOOD_NAMES.map((n) => features(MOODS[n]));
/** The weights summing to one counts this much more than any one feature. */
const SUM_WEIGHT = 10;

/** Least squares, by the normal equations, for the moods' weights that make up `look`. */
function moodWeights(look: SkyLook): number[] {
  const f = features(look), n = MOOD_NAMES.length;
  const rows = [...f.map((v, k) => ({ a: MOOD_FEATURES.map((m) => m[k]!), b: v })),
    { a: MOOD_NAMES.map(() => SUM_WEIGHT), b: SUM_WEIGHT }];
  const m = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) =>
    rows.reduce((s, r) => s + r.a[i]! * (j === n ? r.b : r.a[j]!), 0)));
  for (let c = 0; c < n; c++) {
    const p = m.slice(c).reduce((best, r, i) => (Math.abs(r[c]!) > Math.abs(m[best]![c]!) ? c + i : best), c);
    [m[c], m[p]] = [m[p]!, m[c]!];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const k = m[r]![c]! / m[c]![c]!;
      for (let j = c; j <= n; j++) m[r]![j]! -= k * m[c]![j]!;
    }
  }
  const w = m.map((r, i) => Math.max(0, r[n]! / r[i]!));
  const sum = w.reduce((s, v) => s + v, 0);
  return sum > 1e-9 ? w.map((v) => v / sum) : MOOD_NAMES.map((name) => (name === "meadow" ? 1 : 0));
}

const SNAP = 1e-6;

export function cloudLookFor(look: SkyLook): CloudLook {
  if (look.clouds) return look.clouds;
  const w = moodWeights(look);
  const only = w.findIndex((v) => v > 1 - SNAP);
  if (only >= 0) return CLOUD_LOOKS[MOOD_NAMES[only]!];
  const mix = (pick: (c: CloudLook) => number) =>
    MOOD_NAMES.reduce((s, name, i) => s + w[i]! * pick(CLOUD_LOOKS[name]), 0);
  const rgb = (pick: (c: CloudLook) => Rgb): Rgb => [mix((c) => pick(c)[0]), mix((c) => pick(c)[1]), mix((c) => pick(c)[2])];
  return {
    cover: mix((c) => c.cover), baseM: mix((c) => c.baseM), thicknessM: mix((c) => c.thicknessM),
    density: mix((c) => c.density), lit: rgb((c) => c.lit), shade: rgb((c) => c.shade), shadow: mix((c) => c.shadow),
  };
}
