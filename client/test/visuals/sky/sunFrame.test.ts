import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { SUN_FRAME, sunFrameAt } from "../../../src/visuals/sky/sunFrame.js";

const SUN = { x: -0.4, y: 0.75, z: -0.53 };

describe("the overworld's sun shadow frame", () => {
  test("is a square round what the camera looks at, at least the smallest, wider as the camera pulls back", () => {
    const near = sunFrameAt(SUN, { x: 10, y: 0, z: 5 }, 12, 2048);
    const far = sunFrameAt(SUN, { x: 10, y: 0, z: 5 }, 40, 2048);
    assert.equal(near.radiusM, SUN_FRAME.minRadiusM + (SUN_FRAME.radiusStepM - (SUN_FRAME.minRadiusM % SUN_FRAME.radiusStepM)) % SUN_FRAME.radiusStepM);
    assert.ok(far.radiusM >= 40 * SUN_FRAME.radiusPerCameraM);
    assert.equal(far.radiusM % SUN_FRAME.radiusStepM, 0);
  });

  test("stands up the light's way from the focus", () => {
    const f = sunFrameAt(SUN, { x: 0, y: 0, z: 0 }, 20, 2048);
    const l = Math.hypot(SUN.x, SUN.y, SUN.z);
    assert.ok(Math.abs(f.position.y - (SUN.y / l) * SUN_FRAME.backM) < 0.1);
    assert.ok(f.maxZ > SUN_FRAME.backM);
  });

  test("moves only by whole texels, so a shadow's edge doesn't crawl as the camera follows", () => {
    const a = sunFrameAt(SUN, { x: 3, y: 0, z: 4 }, 20, 2048);
    const b = sunFrameAt(SUN, { x: 3.004, y: 0, z: 4.002 }, 20, 2048);
    // Moving along the light's own way changes nothing in the map: only a sideways step counts.
    const l = Math.hypot(SUN.x, SUN.y, SUN.z), d = { x: b.position.x - a.position.x, y: b.position.y - a.position.y,
      z: b.position.z - a.position.z };
    const along = (d.x * SUN.x + d.y * SUN.y + d.z * SUN.z) / l;
    assert.ok(Math.hypot(d.x - (along * SUN.x) / l, d.y - (along * SUN.y) / l, d.z - (along * SUN.z) / l) < 1e-9);
    const c = sunFrameAt(SUN, { x: 9, y: 0, z: 4 }, 20, 2048);
    assert.ok(Math.hypot(c.position.x - a.position.x, c.position.z - a.position.z) > 1);
  });
});
