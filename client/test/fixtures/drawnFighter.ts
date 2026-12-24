import { Color3 } from "@babylonjs/core";
import { ColorCurves } from "@babylonjs/core/Materials/colorCurves.js";
import type { SkyLook } from "../../src/visuals/sky/sky.js";
import { ENEMY_FILL, ENEMY_SHADE_TINT } from "../../src/visuals/enemies/shape.js";
import { blendGrade, copyGrade, type Grade } from "../../src/visuals/mood/grade.js";
import { neutralToe } from "../../src/visuals/mood/toe.js";
import { daylightAt } from "../../src/visuals/sky/daylight.js";
import { lightsAt } from "../../src/visuals/sky/lights.js";
import { capScale } from "../../src/visuals/toon/cap.js";
import type { FighterRamp } from "../../src/visuals/toon/palette.js";
import { fighterGain, fighterLightHue, shadeTint, TOON, type Rgb } from "../../src/visuals/toon/tone.js";

/** Which of the cel light's flat bands: the shade side, the half light, the full light. */
export type Band = "shade" | "half" | "lit";
const LEVEL: Record<Band, number> = { shade: TOON.levels[0], half: TOON.levels[1], lit: TOON.levels[2] };

type Three = [number, number, number];
const each = (c: Three, f: (x: number, i: number) => number): Three => [f(c[0], 0), f(c[1], 1), f(c[2], 2)];
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lumaOf = (c: Rgb) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

const hueOf = (light: Rgb): Rgb => {
  const y = lumaOf(light);
  return fighterLightHue({ r: light.r / y, g: light.g / y, b: light.b / y });
};

/** Khronos PBR Neutral's highlight end, as Babylon's shader has it. */
function compressed(c: Three): Three {
  const start = 0.8 - 0.04, peak = Math.max(...c);
  if (peak < start) return c;
  const d = 1 - start, top = 1 - (d * d) / (peak + d - start), g = 1 - 1 / (0.15 * (peak - top) + 1);
  return each(c, (x) => x * (top / peak) * (1 - g) + top * g);
}

/**
 * The colour (sRGB, 0..1) an enemy's flat matte material of `ramp` reaches the screen as, in `look` at a time of day:
 * the cel light, then the mood's exposure, tone mapper, contrast and curves (no fog, vignette or bloom). The grade
 * strengthens a colour's lean a lot, so a ramp is judged by this and not by its own hex.
 */
export function drawnFighter(ramp: FighterRamp, look: SkyLook, fraction: number, band: Band): Rgb {
  const base = Color3.FromHexString(ramp.mid), l = lightsAt(look, fraction);
  const sum = l.skyLight.diffuse.scale(l.skyLight.intensity).add(l.body.diffuse.scale(l.body.intensity));
  const full = lumaOf(sum), hue = hueOf(sum);
  // The shade side has only the sky's light, so its hue; the ceiling is set by the whole light's.
  const own = band === "shade" ? hueOf(l.skyLight.diffuse) : hue;
  const k = full * fighterGain(full);
  const cap = capScale(Math.max(hue.r * base.r, hue.g * base.g, hue.b * base.b) * k);
  const tint = band === "shade" ? shadeTint(base, Color3.FromHexString(ramp.shade)) : { r: 1, g: 1, b: 1 };
  const channel = (c: "r" | "g" | "b") =>
    clamp01(base[c] * (own[c] * k * LEVEL[band] * tint[c] * cap + ENEMY_SHADE_TINT[c] * ENEMY_FILL));
  return graded([channel("r"), channel("g"), channel("b")], gradeAt(look, daylightAt(fraction).night));
}

/** The grade as the sky sets it: a fight's own at night (sky.ts), else the day's. */
export const gradeAt = ({ grade, nightGrade }: SkyLook, night: number): Grade =>
  nightGrade && night > 0 ? blendGrade(copyGrade(grade), nightGrade, night) : grade;

export function graded(c: Three, grade: Grade): Rgb {
  const linear = each(c, (x) => x ** 2.2 * grade.exposure);
  const mapped = each(compressed(neutralToe(linear)), (x) => clamp01(Math.max(0, x) ** (1 / 2.2)));
  const crisp = each(mapped, (x) => x + (x * x * (3 - 2 * x) - x) * (grade.contrast - 1));
  const curves = new ColorCurves(), tones = { global: grade.global, shadows: grade.shadows, highlights: grade.highlights };
  for (const [name, tone] of Object.entries(tones) as [keyof typeof tones, typeof grade.global][]) {
    curves[`${name}Hue`] = tone.hue;
    curves[`${name}Density`] = tone.density;
    curves[`${name}Saturation`] = tone.saturation;
  }
  const set = curveUniforms(curves);
  const luma = 0.2126 * crisp[0] + 0.7152 * crisp[1] + 0.0722 * crisp[2];
  const hi = clamp01(luma * 3 - 1.5), lo = clamp01(1.5 - luma * 3);
  const at = (i: number) => set.neutral[i]! + hi * set.positive[i]! - lo * set.negative[i]!;
  const [r, g, b] = each(crisp, (x, i) => clamp01(luma + (x * at(i) - luma) * at(3)));
  return { r, g, b };
}

/** Babylon's own curve numbers, as it hands them to the shader. */
function curveUniforms(curves: ColorCurves): Record<"positive" | "neutral" | "negative", number[]> {
  const got: Record<string, number[]> = {};
  const effect = { setFloat4: (name: string, ...v: number[]) => { got[name] = v; } };
  ColorCurves.Bind(curves, effect as unknown as Parameters<typeof ColorCurves.Bind>[1], "positive", "neutral", "negative");
  return got as ReturnType<typeof curveUniforms>;
}
