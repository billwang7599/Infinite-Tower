import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Effect } from "@babylonjs/core";
import { SPRITE_TILT_RAD } from "../../../src/visuals/overworld/cards.js";
import { leanFor, overHead } from "../../../src/visuals/overworld/scene.js";
import { tiltShiftShare } from "../../../src/visuals/post/tiltShift.js";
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
    for (const deg of [25, 40, 50]) assert.equal(leanFor(deg * DEG), SPRITE_TILT_RAD);
    assert.ok(leanFor(80 * DEG) > 2 * SPRITE_TILT_RAD);
  });

  test("stand upright seen from the level or below, easing into their lean as the camera rises", () => {
    for (const deg of [0, -20, -70]) assert.equal(leanFor(deg * DEG), 0);
    assert.ok(leanFor(12 * DEG) > 0 && leanFor(12 * DEG) < SPRITE_TILT_RAD);
    assert.deepEqual(overHead(1.5, 0.1), { back: 0, up: 1.5 });
  });

  test("their names stay straight over their feet as usual, and go along with them as they lean", () => {
    assert.deepEqual(overHead(1.5, SPRITE_TILT_RAD), { back: 0, up: 1.5 });
    const { back, up } = overHead(1.5, 0.7);
    assert.ok(Math.abs(back - 1.5 * Math.sin(0.7)) < 1e-9 && up < 1.5);
  });
});

describe("the soft far edge", () => {
  test("is only there looking down at the land, never over the sky", () => {
    assert.equal(tiltShiftShare(0.28), 0);
    assert.equal(tiltShiftShare(-1), 0);
    assert.equal(tiltShiftShare(0.87), 1);
  });
});
