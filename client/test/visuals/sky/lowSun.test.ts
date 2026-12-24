import assert from "node:assert/strict";
import { test } from "node:test";
import { moonLightAt as moonAt, sunLightAt as sunAt } from "../../../src/visuals/sky/bodies.js";
import { LOW_SUN, sunShadowDarkness, shadowOffset } from "../../../src/visuals/sky/lowSun.js";

const heightAt = (fraction: number) => { const s = sunAt(fraction); return s.y / Math.hypot(s.x, s.y, s.z); };

test("the sun's shadows keep their full shade by day and lighten as it sets, never going", () => {
  assert.ok(Math.abs(sunShadowDarkness(heightAt(0.5)) - LOW_SUN.shade) < 1e-9);
  const dusk = sunShadowDarkness(heightAt(0.77));
  assert.ok(dusk > LOW_SUN.shade + 0.15 && dusk < 0.8, `dusk ${dusk.toFixed(2)}`);
  let last = 0;
  for (let h = 1; h >= 0; h -= 0.02) { const d = sunShadowDarkness(h); assert.ok(d >= last - 1e-9); last = d; }
});

test("a low sun's shadows are offset enough not to stripe flat ground; a high sun's stay tight to what casts them", () => {
  assert.ok(shadowOffset(heightAt(0.77)) >= 0.06, `dusk ${shadowOffset(heightAt(0.77)).toFixed(3)}`);
  assert.ok(shadowOffset(heightAt(0.5)) <= 0.02 + 1e-9);
});

test("the midnight moon's shadows stay tight too: a bigger offset ate a lamp post's, and its lantern's lay loose", () => {
  const m = moonAt(0);
  assert.ok(shadowOffset(m.y / Math.hypot(m.x, m.y, m.z)) <= 0.021);
});
