import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ColorCurves } from "@babylonjs/core/Materials/colorCurves.js";
import { greyed, plaza, slabs, type FloorColor } from "../../../src/visuals/arenas/floors.js";
import { tone } from "../../../src/visuals/arenas/ramps.js";
import { MOODS } from "../../../src/visuals/mood/moods.js";
import { neutralToe } from "../../../src/visuals/mood/toe.js";

type Rgb = [number, number, number];
const RADIUS = 16;

/**
 * The dust mood's noon, as the quarry floor was measured in Firefox: its paint (170,156,129) drew at (162,150,119)
 * with the grade off, so the light's share per channel, linear; and the lower frame's vignette about 0.85. Then the
 * image processing shader's steps: the tone mapper's toe (ours, toe.ts), gamma, contrast, the colour curves.
 */
const lin = (c: number) => c ** 2.2;
const NOON_LIGHT: Rgb = [lin(162 / 170), lin(150 / 156), lin(119 / 129)];
const VIGNETTE = 0.85;

function curvesOf(): (c: Rgb) => Rgb {
  const g = MOODS.dust.grade, curves = new ColorCurves(), u: Record<string, number[]> = {};
  Object.assign(curves, {
    globalHue: g.global.hue, globalDensity: g.global.density, globalSaturation: g.global.saturation,
    shadowsHue: g.shadows.hue, shadowsDensity: g.shadows.density, shadowsSaturation: g.shadows.saturation,
    highlightsHue: g.highlights.hue, highlightsDensity: g.highlights.density, highlightsSaturation: g.highlights.saturation,
  });
  ColorCurves.Bind(curves, { setFloat4: (n: string, a: number, b: number, c: number, d: number) => { u[n] = [a, b, c, d]; } } as never);
  const N = u.vCameraColorCurveNeutral!, P = u.vCameraColorCurvePositive!, M = u.vCameraColorCurveNegative!;
  return (c) => {
    const L = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const up = Math.min(1, Math.max(0, L * 3 - 1.5)), down = Math.min(1, Math.max(0, -L * 3 + 1.5));
    const k = [0, 1, 2, 3].map((i) => N[i]! + up * P[i]! - down * M[i]!);
    return c.map((x, i) => L + (x * k[i]! - L) * k[3]!) as Rgb;
  };
}

/** A paint colour (sRGB 0–1) as the dust mood draws it at noon (sRGB 0–1). */
function drawnAtNoon(paint: Rgb): Rgb {
  const exposed = paint.map((c, i) => lin(c) * NOON_LIGHT[i]! * VIGNETTE * MOODS.dust.grade.exposure) as Rgb;
  const toned = neutralToe(exposed).map((c) => Math.min(1, Math.max(0, c)) ** (1 / 2.2)) as Rgb;
  const k = MOODS.dust.grade.contrast - 1;
  const contrasted = toned.map((x) => x + (x * x * (3 - 2 * x) - x) * k) as Rgb;
  return curvesOf()(contrasted);
}

function hue([r, g, b]: Rgb): number {
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  if (d === 0) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

function average(floor: FloorColor): Rgb {
  const sum: Rgb = [0, 0, 0];
  let n = 0;
  // The open floor: the ring of moss and earth near the rim is meant to lean green.
  for (let x = -11; x <= 11; x += 0.73) for (let z = -11; z <= 11; z += 0.61) {
    if (Math.hypot(x, z) > RADIUS - 6) continue;
    const c = floor(x, z);
    sum[0] += c[0]; sum[1] += c[1]; sum[2] += c[2]; n++;
  }
  return sum.map((s) => s / n) as Rgb;
}

describe("the dust arenas' floors at noon", () => {
  // Olive and khaki are a darkened yellow (a hue past about 40°); warm sandstone and warm stone sit toward orange.
  for (const [name, floor] of Object.entries({ quarry: slabs(RADIUS), ruins: plaza(RADIUS) })) {
    test(`the ${name} floor draws warm, not olive`, () => {
      const drawn = drawnAtNoon(average(floor)), h = hue(drawn);
      assert.ok(h >= 24 && h <= 36, `${name} draws at hue ${h.toFixed(1)}°, ${drawn.map((c) => Math.round(c * 255))}`);
    });
  }
});

describe("a floor's colour", () => {
  test("a fight's floor is a creamy stone at noon, not orange: the sun adds warmth of its own", () => {
    for (const [name, floor] of Object.entries({ quarry: slabs(RADIUS), ruins: plaza(RADIUS) })) {
      const [r, , b] = drawnAtNoon(average(floor));
      assert.ok(b / r > 0.67, `${name} draws at blue ${(b / r).toFixed(2)} of its red`);
    }
  });
  test("greying keeps the hue and the brightness", () => {
    const c: Rgb = [0.7, 0.6, 0.5], g = greyed(c, 0.5), luma = ([r, y, b]: Rgb) => 0.2126 * r + 0.7152 * y + 0.0722 * b;
    assert.ok(Math.abs(hue(c) - hue(g)) < 0.01 && Math.abs(luma(c) - luma(g)) < 1e-9);
    assert.ok(Math.abs((g[0] - g[2]) - 0.1) < 1e-9, "half of its colour is gone");
  });
});

describe("the quarry's models at noon", () => {
  // The cut steps, the shelf's stacks and the crane's load are baked from quarryStone (art-lab/blender/arena_quarry.py,
  // cut_stone: tones about 0.75 to 1.05, dust toward 0.4) and fill most of the picture, so they must read warm too.
  for (const at of [0.4, 0.75, 0.9, 1.05]) {
    test(`quarryStone at ${at} draws warm sandstone, not khaki`, () => {
      const drawn = drawnAtNoon(tone("quarryStone", at).asArray() as Rgb), h = hue(drawn);
      assert.ok(h >= 24 && h <= 36, `draws at hue ${h.toFixed(1)}°, ${drawn.map((c) => Math.round(c * 255))}`);
    });
  }
});
