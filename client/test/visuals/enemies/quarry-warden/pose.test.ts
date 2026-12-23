import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { STAND, wardenPose, type WardenMoment } from "../../../../src/visuals/enemies/quarry-warden/pose.js";

const at = (over: Partial<WardenMoment>): WardenMoment => ({
  state: "approach", stateTime: 0, move: null, windup: 1.3, recover: 1.3, duration: 0, raging: false, ...over,
});

describe("the Quarry Warden's pose", () => {
  test("standing, it stands", () => {
    assert.deepEqual(wardenPose(at({})), STAND);
  });

  test("each wind-up shows its own silhouette early, by half a second", () => {
    const hammer = wardenPose(at({ state: "giantWindup", move: "hammer", stateTime: 0.5 }));
    const sweep = wardenPose(at({ state: "giantWindup", move: "sweep", stateTime: 0.5, windup: 1 }));
    const stomp = wardenPose(at({ state: "giantWindup", move: "stomp", stateTime: 0.5, windup: 1.4 }));
    assert.ok(hammer.rightArm < -2.4, "the fist raised high");
    assert.ok(sweep.leftSwing > 1, "the long arm drawn across");
    assert.ok(stomp.leftLeg < -1.2 && stomp.lean < -0.3, "the knee drawn up high, leaning back");
    assert.ok(stomp.leftArm > 0.2 && stomp.rightArm > 0.2, "both arms low, thrown back: nothing like the hammer's raised fist");
    // Only the hammer raises an arm high; only the stomp lifts a leg.
    assert.ok(sweep.rightArm > -1 && hammer.leftLeg === 0 && sweep.leftLeg === 0);
  });

  test("the hammer's fist stays down on the ground in its opening, then rises at the end", () => {
    const planted = wardenPose(at({ state: "giantRecover", move: "hammer", stateTime: 0.3, duration: 1.3 }));
    const rising = wardenPose(at({ state: "giantRecover", move: "hammer", stateTime: 1.25, duration: 1.3 }));
    assert.ok(planted.lean > 0.5 && planted.rightArm <= -1 && planted.rightIn < 0);
    assert.ok(rising.rightArm > planted.rightArm);
  });

  test("down, it kneels with its chest low, and rises by the end", () => {
    const down = wardenPose(at({ state: "giantDown", stateTime: 1, duration: 4.5 }));
    const up = wardenPose(at({ state: "giantDown", stateTime: 4.5, duration: 4.5 }));
    assert.equal(down.kneel, 1);
    assert.ok(down.hipsY < 1.2 && down.lean > 0.5);
    assert.ok(up.kneel < 0.01 && Math.abs(up.hipsY - STAND.hipsY) < 0.01);
  });

  test("in its second phase its seams glow brighter", () => {
    assert.ok(wardenPose(at({ raging: true })).glow > wardenPose(at({})).glow);
  });
});
