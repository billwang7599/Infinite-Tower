import assert from "node:assert/strict";
import { test } from "node:test";
import { PERSON } from "../../../src/gfx/people/body.js";
import { CAST } from "../../../src/gfx/people/cast.js";
import { GAITS, poseOf, skeletonOf, strideOf } from "../../../src/gfx/people/pose.js";
import { length, reach, sub, type V3 } from "../../../src/gfx/people/space.js";
import { standingAs } from "../../../src/gfx/people/stances.js";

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

test("everyone stands their own way, hands where they can reach and both feet down", () => {
  for (const { person: { build, stance } } of Object.values(CAST)) {
    const pose = standingAs(poseOf("stand", 0), stance!, [null, null]), s = skeletonOf(build, pose);
    s.arms.forEach(({ from, mid, end }) => {
      assert.ok(Math.abs(length(sub(mid, from)) - build.upperArm) < 0.05 && Math.abs(length(sub(end, mid)) - build.foreArm) < 0.05);
    });
    for (const { end } of s.legs) assert.ok(Math.abs(end[1] - build.ankle[0]) < 0.3, "an ankle at its height over the ground");
    for (const v of s.head.at) assert.equal(v, Math.round(v));
  }
});

test("a hand with gear in it holds it, whatever the way they stand", () => {
  const pose = poseOf("stand", 0), { stance } = CAST.player.person;
  assert.equal(standingAs(pose, stance!, ["shield", null]).arms[0], pose.arms[0]);
  assert.equal(standingAs(pose, stance!, ["shield", null]).arms[1], stance!.arms[1]);
});
