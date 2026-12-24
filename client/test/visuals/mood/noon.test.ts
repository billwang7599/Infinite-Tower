import assert from "node:assert/strict";
import { test } from "node:test";
import { blendLook, copyLook } from "../../../src/visuals/mood/look.js";
import { MOODS } from "../../../src/visuals/mood/moods.js";
import { gradeUnder } from "../../../src/visuals/mood/noon.js";
import { sunHeightAt } from "../../../src/visuals/sky/daylight.js";

const exposureAt = (fraction: number) => gradeUnder(MOODS.meadow, sunHeightAt(fraction).altDeg).exposure;

test("an open meadow is exposed brighter at noon than at dusk or night, which keep the mood's own exposure", () => {
  assert.ok(exposureAt(0.5) > MOODS.meadow.grade.exposure * 1.2);
  for (const f of [0, 0.23, 0.77, 0.9]) assert.equal(exposureAt(f), MOODS.meadow.grade.exposure);
});

test("its corners clear at noon and only then", () => {
  const vignetteAt = (f: number) => gradeUnder(MOODS.meadow, sunHeightAt(f).altDeg).vignette;
  assert.ok(vignetteAt(0.5) <= MOODS.meadow.grade.vignette * 0.6);
  for (const f of [0, 0.23, 0.77]) assert.equal(vignetteAt(f), MOODS.meadow.grade.vignette);
});

test("it comes in smoothly over the morning", () => {
  for (let f = 0.2; f < 0.8; f += 0.002) assert.ok(Math.abs(exposureAt(f + 0.002) - exposureAt(f)) < 0.02, f.toFixed(3));
});

test("a mood without one is left alone, and walking between two blends it", () => {
  assert.equal(gradeUnder(MOODS.gloam, 60), MOODS.gloam.grade);
  const half = blendLook(copyLook(MOODS.gloam), MOODS.meadow, 0.5);
  assert.ok(Math.abs(half.noon! - (1 + MOODS.meadow.noon!) / 2) < 1e-9);
});
