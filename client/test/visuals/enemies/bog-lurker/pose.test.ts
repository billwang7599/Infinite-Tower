import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { SlamDef } from "@infinite-tower/shared";
import { lurkerPose } from "../../../../src/visuals/enemies/bog-lurker/pose.js";

const SLAM = { windup: 1.3, lockAt: 0.35, active: 0.15, sweep: { windup: 0.75, active: 0.2 } } as SlamDef;

describe("the bog lurker's pose", () => {
  test("it lies low in the bog while it walks, and rises out of it over its wind-up, rearing back", () => {
    const low = lurkerPose("approach", 0, SLAM);
    const early = lurkerPose("slamWindup", 0.2, SLAM), top = lurkerPose("slamWindup", SLAM.windup - SLAM.lockAt, SLAM);
    assert.ok(low.sink > early.sink && early.sink > top.sink);
    assert.ok(top.lean < early.lean && top.lean < 0 && top.arms > early.arms);
  });

  test("it shakes as it rises, then holds still once its line is locked", () => {
    assert.ok(lurkerPose("slamWindup", 0.5, SLAM).tremble > 0);
    assert.equal(lurkerPose("slamWindup", SLAM.windup - 0.05, SLAM).tremble, 0);
  });

  test("the slam throws it forward, arms down", () => {
    const top = lurkerPose("slamWindup", SLAM.windup, SLAM), down = lurkerPose("slam", SLAM.active, SLAM);
    assert.ok(down.lean > 0 && down.arms < top.arms);
  });

  test("it coils before the sweep, then turns a whole circle", () => {
    assert.ok(lurkerPose("sweepWindup", SLAM.sweep.windup, SLAM).spin < 0);
    assert.ok(Math.abs(lurkerPose("sweep", SLAM.sweep.active, SLAM).spin - 2 * Math.PI) < 1e-9);
  });

  test("dying, it rolls over and sinks, not all at once", () => {
    assert.ok(lurkerPose("dead", 0.05).roll < 0.2);
    const dead = lurkerPose("dead", 1);
    assert.ok(Math.abs(dead.roll - Math.PI / 2) < 1e-9);
    assert.ok(dead.sink > lurkerPose("approach", 0).sink);
  });

  test("its two tells are told apart by shape: the slam rears up square, the sweep coils low with one limb out", () => {
    const slam = lurkerPose("slamWindup", 0.6, SLAM), sweep = lurkerPose("sweepWindup", 0.45, SLAM);
    assert.ok(slam.arms > 0.8 && slam.armOut[0] === slam.armOut[1], "both arms up together");
    assert.ok(sweep.arms < 0.2 && sweep.armOut[0] > 0.5 && sweep.armOut[1] === 0, "one forelimb cocked wide");
    assert.ok(sweep.sink > slam.sink && sweep.spin < -0.3 && slam.spin === 0);
  });

  test("its sweep's forelimb stays flung out as it turns", () => {
    assert.ok(lurkerPose("sweep", 0.1, SLAM).armOut[0] > 0.5);
  });

  test("its sweep met: thrown back the other way, the limb flung up; worn down: slumped, limbs limp, head down", () => {
    const met = lurkerPose("staggered", 0.12, SLAM, false, 0.4);
    assert.ok(met.spin > 0.3 && met.armUp[0] > 0.8 && met.armOut[0] > 1);
    const down = lurkerPose("staggered", 0.6, SLAM, false, 1.2, true);
    assert.ok(down.lean > 0.2 && down.arms < -0.3 && down.headPitch > 0.4);
  });

  test("stuck after its slam it heaves at its buried limbs, then frees itself at the end", () => {
    const SL = { ...SLAM, recover: 1.5 } as SlamDef;
    assert.ok(lurkerPose("slamRecover", 0.5, SL).lean > 0.2);
    assert.ok(lurkerPose("slamRecover", 1.5, SL).lean < 0.01);
  });

  test("its surge (the danger slam) first sinks under, eyes dark, then rises higher than a plain slam, arms higher", () => {
    const SLAM = { windup: 1.3, lockAt: 0.35, danger: { windup: 1.8, damageFactor: 1.4, missOpenTime: 0.7, chance: 1,
      cooldown: 9, firstDelay: 0 } } as unknown as SlamDef;
    const plain = lurkerPose("slamWindup", 0.2, SLAM), under = lurkerPose("slamWindup", 0.2, SLAM, true);
    assert.ok(under.sink > plain.sink && under.glow === 0, "under the bog");
    const up = lurkerPose("slamWindup", 1.5, SLAM, true), plainUp = lurkerPose("slamWindup", 1.0, SLAM);
    assert.ok(up.sink < plainUp.sink && up.arms > plainUp.arms, "taller, arms higher");
  });
});
