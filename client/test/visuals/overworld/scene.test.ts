import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Effect } from "@babylonjs/core";
import { leanFor, overHead, SPRITE_TILT_RAD } from "../../../src/visuals/overworld/scene.js";
import "../../../src/visuals/sky/dome.js";

describe("the overworld's sun haze", () => {
  test("is drawn on the sky, so walls near the camera never take its tint", () => {
    assert.doesNotMatch(Effect.ShadersStore.tiltShiftFragmentShader!, /toSun|haze/);
    assert.match(Effect.ShadersStore.skyDomeFragmentShader!, /haze/);
  });
});

describe("people seen from high up", () => {
  const DEG = Math.PI / 180;

  test("lean as they always do from the usual angles, and further back only once the camera is high", () => {
    for (const deg of [12, 30, 50]) assert.equal(leanFor(deg * DEG), SPRITE_TILT_RAD);
    assert.ok(leanFor(80 * DEG) > 2 * SPRITE_TILT_RAD);
  });

  test("their names stay straight over their feet as usual, and go along with them as they lean", () => {
    assert.deepEqual(overHead(1.5, SPRITE_TILT_RAD), { back: 0, up: 1.5 });
    const { back, up } = overHead(1.5, 0.7);
    assert.ok(Math.abs(back - 1.5 * Math.sin(0.7)) < 1e-9 && up < 1.5);
  });
});
