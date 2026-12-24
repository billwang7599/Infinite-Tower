import assert from "node:assert/strict";
import { test } from "node:test";
import { PERSON } from "../../../src/gfx/people/body.js";
import { GAITS, poseOf, skeletonOf, strideOf } from "../../../src/gfx/people/pose.js";
import { length, reach, sub, type V3 } from "../../../src/gfx/people/space.js";

test("a planted foot goes back under the body just as fast as the ground goes by", () => {
  for (const gait of ["walk", "run"] as const) {
    const { frames, planted } = GAITS[gait], perFrame = strideOf(gait, PERSON) / frames;
    for (let f = 0; (f + 1) / frames < planted; f++) {
      const back = poseOf(gait, f).legs[0].footZ - poseOf(gait, f + 1).legs[0].footZ;
      assert.ok(Math.abs(back - perFrame) < 1e-6, `${gait} ${f}`);
    }
  }
});

test("the two legs take turns, half a round apart", () => {
  for (const gait of ["walk", "run"] as const) for (let f = 0; f < 4; f++) {
    assert.ok(Math.abs(poseOf(gait, f).legs[0].footZ - poseOf(gait, f + 4).legs[1].footZ) < 1e-9);
  }
});

test("the head moves by whole pixels only, so its drawing never crawls", () => {
  for (const gait of ["walk", "run"] as const) for (let f = 0; f < GAITS[gait].frames; f++) {
    for (const v of skeletonOf(PERSON, poseOf(gait, f)).head.at) assert.equal(v, Math.round(v));
  }
});

test("a limb's bones keep their lengths, reaching or not", () => {
  const from: V3 = [0, 10, 0];
  for (const to of [[0, 2, 3], [0, -30, 0]] as V3[]) {
    const { mid, end } = reach(from, to, 5, 6, [0, 0, 1]);
    assert.ok(Math.abs(length(sub(mid, from)) - 5) < 0.05 && Math.abs(length(sub(end, mid)) - 6) < 0.05);
  }
});
