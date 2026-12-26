/**
 * A land's mood in its fights: its own light, sky and grade, so the arena looks like where it is, with nights kept for a
 * close, low camera: lit enough to read a foe by, never so much that a moonlit field looks like an overcast noon.
 */
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Theme } from "@infinite-tower/shared";
import { REGION_LOOKS } from "../regions/index.js";
import type { SkyLook } from "../sky/sky.js";
import type { Grade } from "./grade.js";

/** The most a fight's night may be lit. */
export const NIGHT_MOST = { intensity: 1.2, nightFill: 1.25 };

/** The night's grade from the day's: bluer shadows, closer corners, and in a green land less colour, since greens most of
 * all look lit. Among stone it's kept: drained, the three Kobolds' hides ran together. */
const nightOf = (day: Grade, green: boolean): Grade => ({
  ...day, vignette: day.vignette + 0.4, contrast: green ? day.contrast : 1.28,
  global: { hue: 225, density: 6, saturation: green ? Math.min(day.global.saturation, DRAINED) : day.global.saturation },
  shadows: { hue: 222, density: 34, saturation: green ? -6 : 12 }, highlights: { hue: 215, density: 6, saturation: -4 },
});
const DRAINED = -30;
const STONE: ReadonlySet<Theme> = new Set<Theme>(["quarry", "kingdom"]);
/** No land's fights are drained further than this: foes' own colours would go too. */
const LEAST_SATURATION = -16;
/** Among stone a fight has a little more colour than a walk does, for the same reason as at night, a greyer
 * moon, and in the quarry a calmer low sun: the world's draws a wall it grazes rust-orange. */
const STONE_SATURATION = 10, STONE_MOON = new Color3(0.81, 0.825, 0.89), CALM_SUN = { color: new Color3(1, 0.88, 0.72), leastShare: 0.8 };

export function fightMood(theme: Theme): SkyLook {
  const { env } = REGION_LOOKS[theme], { fight, ...moon } = env.moon, lit = fight ?? moon, stone = STONE.has(theme);
  const grade: Grade = {
    ...env.grade, global: { ...env.grade.global, saturation: stone ? STONE_SATURATION : Math.max(env.grade.global.saturation, LEAST_SATURATION) },
  };
  return {
    ...env, midnight: 1, grade, nightGrade: nightOf(grade, !stone),
    sun: theme === "quarry" ? { ...env.sun, ...CALM_SUN } : env.sun,
    moon: { ...moon, color: stone ? STONE_MOON : moon.color, intensity: Math.min(lit.intensity, NIGHT_MOST.intensity), nightFill: Math.min(lit.nightFill, NIGHT_MOST.nightFill) },
  };
}
