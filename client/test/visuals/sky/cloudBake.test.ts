import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { bakeShift, bakeStale, driftHeightM, stripRows, type BakeStart } from "../../../src/visuals/sky/cloudBake.js";
import { CLOUD_MAP_M, CLOUD_PUFFS_M, CLOUD_WIND, cloudShape } from "../../../src/visuals/sky/cloudField.js";
import { CLOUD_LOOKS } from "../../../src/visuals/sky/cloudLook.js";
import { BAKED_CLOUDS_GLSL, bakeShader } from "../../../src/visuals/sky/cloudShaders.js";
import { SKY_TIERS } from "../../../src/visuals/sky/tiers.js";

const start: BakeStart = {
  sec: 100, eye: { x: 10, z: -4 }, toLight: { x: 0, y: 1, z: 0 }, shape: cloudShape(CLOUD_LOOKS.meadow),
};

describe("baking the clouds' picture a strip a frame", () => {
  test("the strips cover every row once, in order", () => {
    for (const { mapPx, strips } of [SKY_TIERS.medium, SKY_TIERS.high, SKY_TIERS.ultra, { mapPx: 100, strips: 7 }]) {
      let row = 0;
      for (let k = 0; k < strips; k++) {
        const { from, count } = stripRows(k, strips, mapPx);
        assert.equal(from, row);
        assert.ok(count > 0);
        row += count;
      }
      assert.equal(row, mapPx);
    }
  });

  test("a bake just begun is where its clouds are", () => {
    assert.deepEqual(bakeShift(start, start.sec, start.eye), { x: 0, z: 0 });
  });

  test("the wind carries its clouds on, and walking under them moves them back", () => {
    const h = driftHeightM(start.shape), later = bakeShift(start, start.sec + 2, start.eye);
    assert.ok(Math.abs(later.x * h + CLOUD_WIND.x * 2) < 1e-9 && Math.abs(later.z * h + CLOUD_WIND.z * 2) < 1e-9);
    const walked = bakeShift(start, start.sec, { x: start.eye.x + 5, z: start.eye.z });
    assert.ok(Math.abs(walked.x * h - 5) < 1e-9 && walked.z === 0);
  });

  test("it stays good for the few seconds it's shown, even walking", () => {
    assert.equal(bakeStale(start, { ...start, sec: start.sec + 6, eye: { x: start.eye.x + 40, z: start.eye.z } }), false);
  });

  test("it's thrown away for a new hour, another place's clouds, or after a long fight", () => {
    assert.equal(bakeStale(start, { ...start, toLight: { x: 0.6, y: 0.8, z: 0 } }), true);
    assert.equal(bakeStale(start, { ...start, shape: cloudShape(CLOUD_LOOKS.gloam) }), true);
    assert.equal(bakeStale(start, { ...start, sec: start.sec + 120 }), true);
  });

  test("walking from the meadow into the city's streets doesn't: its clouds ease over", () => {
    assert.equal(bakeStale(start, { ...start, shape: cloudShape(CLOUD_LOOKS.hearth) }), false);
  });

  test("the puffs fit the cover map's tile a whole number of times, so the drift wraps with no jump", () => {
    for (const m of Object.values(CLOUD_PUFFS_M)) assert.ok(Math.abs(CLOUD_MAP_M / m - Math.round(CLOUD_MAP_M / m)) < 1e-9);
  });

  // Babylon splits a shader at its semicolons before it strips the comments.
  test("no comment in the clouds' shaders holds a semicolon", () => {
    for (const line of (bakeShader(8, 2) + BAKED_CLOUDS_GLSL).split("\n")) assert.ok(!/\/\/.*;/.test(line), line);
  });
});
