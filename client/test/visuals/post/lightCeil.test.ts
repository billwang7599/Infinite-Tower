import assert from "node:assert/strict";
import { test } from "node:test";
import { LIGHT_CEIL, LIGHT_CEIL_GLSL, lightCeilScale } from "../../../src/visuals/post/lightCeil.js";

test("a light under the knee, all shade and night, is left exactly as it is", () => {
  for (const m of [0, 0.3, LIGHT_CEIL.knee]) assert.equal(lightCeilScale(m), 1);
});

test("a stronger light is always drawn brighter, never past 1, so nothing is clipped channel by channel", () => {
  let last = 0;
  for (let m = 0; m < 2; m += 0.02) {
    const drawn = m * lightCeilScale(m);
    assert.ok(drawn > last || m === 0, `${m}`);
    assert.ok(drawn <= 1);
    last = drawn;
  }
  assert.ok(5 * lightCeilScale(5) <= 1);
});

test("its shader uses the same numbers", () => {
  assert.ok(LIGHT_CEIL_GLSL.includes(LIGHT_CEIL.knee.toFixed(4)));
});
