import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { fireMix, type Rgb } from "../../../src/visuals/sky/fireMix.js";
import { capScale } from "../../../src/visuals/toon/cap.js";

const times = (a: Rgb, b: Rgb): Rgb => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
const clamp1 = (a: Rgb): Rgb => [Math.min(1, a[0]), Math.min(1, a[1]), Math.min(1, a[2])];
const scale = (a: Rgb, k: number): Rgb => [a[0] * k, a[1] * k, a[2] * k];
const peak = (c: Rgb) => Math.max(...c);

/** The quarry's pale grey-mauve floor, the dusk sky's light on it (red near 1) and a campfire's colour. */
const floor: Rgb = [0.48, 0.45, 0.38];
const dusk: Rgb = [0.97, 0.9, 0.86];
const fireColour: Rgb = [1, 0.42, 0.13];
const STRENGTHS = [0.05, 0.25, 0.5, 1, 2, 3.5];

/** How it was drawn before: the fire summed into the light, the soft cap on the sum, then each channel clamped. */
function before(light: Rgb, fire: Rgb, base: Rgb): Rgb {
  const sum: Rgb = [light[0] + fire[0], light[1] + fire[1], light[2] + fire[2]];
  return times(clamp1(scale(sum, capScale(peak(times(sum, base))))), base);
}

/** How it's drawn now: the light as before (no fire in it), the fire added on top. */
function after(light: Rgb, fire: Rgb, base: Rgb): Rgb {
  const sky = times(clamp1(scale(light, capScale(peak(times(light, base))))), base);
  return fireMix(sky, times(fire, base));
}

describe("a fire's light on scenery", () => {
  test("before, the dusk fire's red was clipped while its green added: green-yellow on the quarry floor", () => {
    const sky = before(dusk, [0, 0, 0], floor), lit = before(dusk, scale(fireColour, 1), floor);
    assert.ok(lit[1] / lit[0] > sky[1] / sky[0], "green gained on red");
  });

  test("at dusk on the quarry floor it warms toward the fire's own colour: never greener, blue never crushed", () => {
    const sky = after(dusk, [0, 0, 0], floor);
    for (const k of STRENGTHS) {
      const fire = scale(fireColour, k), lit = after(dusk, fire, floor), own = times(fire, floor);
      const tag = `fire ×${k}: ${lit.map((c) => c.toFixed(3))}`;
      // Each ratio lies between the sky-lit floor's and the fire's own: a mix of the two hues, no third.
      for (const [a, b] of [[1, 0], [2, 0], [2, 1]] as const) {
        const r = lit[a] / lit[b];
        assert.ok(r <= sky[a] / sky[b] + 1e-9 && r >= own[a] / own[b] - 1e-9, `${tag} channel ${a}/${b}`);
      }
      // Never darker than the floor without it, and never past the soft cap's ceiling.
      assert.ok(peak(lit) >= peak(sky) - 1e-9 && peak(lit) <= 0.9 + 1e-9, tag);
    }
  });

  test("at night a strong fire's heart is capped softly with its hue kept, not clipped to yellow", () => {
    const moon: Rgb = [0.18, 0.2, 0.26];
    const fire = scale(fireColour, 3.5), lit = after(moon, fire, floor), sum = times([0.18 + 3.5, 0.2 + 1.47, 0.26 + 0.455], floor);
    assert.ok(Math.abs(lit[1] / lit[0] - sum[1] / sum[0]) < 1e-9 && Math.abs(lit[2] / lit[0] - sum[2] / sum[0]) < 1e-9);
    assert.ok(peak(lit) < 0.9);
  });

  test("with no fire light, the pixel is exactly as before, at every hour", () => {
    const pale: Rgb = [0.86, 0.82, 0.72];
    for (const light of [dusk, [1.3, 1.2, 1.05], [0.2, 0.22, 0.3], [0.9, 0.7, 0.6]] as Rgb[]) {
      for (const base of [floor, pale]) {
        const sky = times(clamp1(scale(light, capScale(peak(times(light, base))))), base);
        assert.deepEqual(fireMix(sky, [0, 0, 0]), sky);
        assert.deepEqual(after(light, [0, 0, 0], base), before(light, [0, 0, 0], base));
      }
    }
  });
});
