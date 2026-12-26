import assert from "node:assert/strict";
import { test } from "node:test";
import { blendLook, copyLook } from "../../../src/visuals/mood/look.js";
import { MOODS } from "../../../src/visuals/mood/moods.js";
import { gradeUnder } from "../../../src/visuals/mood/noon.js";
import { sunHeightAt } from "../../../src/visuals/sky/daylight.js";

const exposureAt = (fraction: number) => gradeUnder(MOODS.meadow, sunHeightAt(fraction).altDeg).exposure;

test("an open meadow is exposed brighter by day, whole by late afternoon, and the night keeps the mood's own exposure", () => {
  assert.ok(exposureAt(0.5) > MOODS.meadow.grade.exposure * 1.2);
  assert.ok(exposureAt(0.7) > 0.9 * exposureAt(0.5));
  for (const f of [0, 0.15, 0.85, 0.9]) assert.equal(exposureAt(f), MOODS.meadow.grade.exposure);
});

test("its corners clear by day and only then", () => {
  const vignetteAt = (f: number) => gradeUnder(MOODS.meadow, sunHeightAt(f).altDeg).vignette;
  assert.ok(vignetteAt(0.5) <= MOODS.meadow.grade.vignette * 0.6);
  for (const f of [0, 0.15, 0.85]) assert.equal(vignetteAt(f), MOODS.meadow.grade.vignette);
});

test("a place too dark by night is opened up at midnight, and its day isn't changed by it", () => {
  const at = (midnight: number | undefined, altDeg: number) => gradeUnder({ ...MOODS.gloam, midnight }, altDeg).exposure;
  assert.ok(at(1.8, -40) > 1.7 * at(undefined, -40));
  assert.equal(at(1.8, 30), at(undefined, 30));
});

test("it comes in smoothly over the morning", () => {
  for (let f = 0.2; f < 0.8; f += 0.002) assert.ok(Math.abs(exposureAt(f + 0.002) - exposureAt(f)) < 0.06, f.toFixed(3));
});

test("a mood without one is left alone, and walking between two blends it", () => {
  const plain = { ...MOODS.gloam, noon: undefined, midnight: undefined };
  assert.equal(gradeUnder(plain, 60), MOODS.gloam.grade);
  const half = blendLook(copyLook(plain), MOODS.meadow, 0.5);
  assert.ok(Math.abs(half.noon! - (1 + MOODS.meadow.noon!) / 2) < 1e-9);
});
