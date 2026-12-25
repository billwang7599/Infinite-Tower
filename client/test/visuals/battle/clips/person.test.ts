import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";
import { PLAYER_LOOK, type SwingData, type Vec3 } from "@infinite-tower/shared";
import { setMotionClips, swingClipPose } from "../../../../src/visuals/battle/clips/clip.js";
import { frameReach, frameShoulder, keptInWorld, rootRise } from "../../../../src/visuals/battle/person/frame.js";
import { personBuild } from "../../../../src/visuals/battle/person/model.js";
import { personPose, type PersonPose } from "../../../../src/visuals/battle/person/pose.js";
import { MOTIONS } from "../../../../src/visuals/battle/weapons.js";
import { playerDoing } from "../../../fixtures/players.js";
import { swingAt } from "../../../fixtures/swings.js";

const BUILD = personBuild(PLAYER_LOOK);
const pose = (swing: SwingData): PersonPose => personPose(playerDoing("attack", 0), { swing }, MOTIONS.melee, {
  build: BUILD, side: 1, alive: true, dodge: { x: 0, z: 1 }, stagger: { left: 0, of: 0 }, deadTime: 0, time: 0,
  walk: { phase: 0, speed: 0, way: { x: 0, z: 1 } }, alpha: 1,
});
const close = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} vs ${b}`);

describe("a person's swing played from its clip", () => {
  afterEach(() => setMotionClips(true));
  const swing = swingAt("light", "bt", 0), mid = { ...swing, step: Math.round((swing.liveAt + swing.liveUntil) / 2) };

  test("off, the swing made in code is untouched", () => {
    setMotionClips(false);
    const code = pose(mid);
    setMotionClips(true);
    setMotionClips(false);
    assert.deepEqual(pose(mid), code);
  });

  test("on, the hand is the sword shoulder plus the clip's reach, the blade and the body the clip's", () => {
    setMotionClips(true);
    const p = pose(mid), clip = swingClipPose(mid, 1, 1)!, j = { ...p.joints, ...p.under };
    // From the swing frame's shoulder, as its arm reaches it, kept where it is as the body's longer legs bend.
    const legs = clip.joints as Record<"thigh.R" | "shin.R" | "thigh.L" | "shin.L", Vec3>;
    const rise = rootRise({ thighR: legs["thigh.R"], shinR: legs["shin.R"], thighL: legs["thigh.L"], shinL: legs["shin.L"] }, null);
    const hand = keptInWorld(frameReach(frameShoulder(j, 1, BUILD.look.body), {
      x: BUILD.shoulderM + clip.hand.x * BUILD.reachM, y: BUILD.shoulderY + clip.hand.y * BUILD.reachM,
      z: clip.hand.z * BUILD.reachM,
    }), rise, j.root);
    close(p.hand.x, hand.x, "hand x");
    close(p.hand.y, hand.y, "hand y");
    close(p.hand.z, hand.z, "hand z");
    assert.deepEqual(p.blade, clip.blade);
    close(p.under.hips.y, clip.joints.hips!.y, "hips' turn");
    assert.deepEqual(p.frameRise, rise, "standing on the clip's legs");
    assert.equal(p.swing?.set, clip.set);
  });

  test("on, a heavy swing still plays the one made in code", () => {
    const heavy = swingAt("heavy", "bt", 30), code = pose(heavy);
    setMotionClips(true);
    assert.deepEqual(pose(heavy), code);
  });
});
