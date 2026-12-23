import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { keepInFrame } from "../../../src/modes/battle/inFrame.js";

// The keep-in-frame look leaves a look that already shows you exactly alone, and turns one that doesn't the least way.

const FOV = 70 * (Math.PI / 180);
const eye = { x: 0, y: 2, z: -3 };
const mine = [{ x: 0, y: 1.4, z: 0 }, { x: -0.22, y: 1.1, z: 0 }, { x: 0.22, y: 1.1, z: 0 }];
const theirs = [{ x: 0, y: 0, z: 2 }, { x: 0, y: 1.3, z: 2 }];
const tiltOf = (at: { x: number; y: number; z: number }) => Math.atan2(at.y - eye.y, Math.hypot(at.x - eye.x, at.z - eye.z));

describe("keepInFrame", () => {
  test("you and the foe in view: the look is left exactly as it was", () => {
    const at = { x: 0, y: 1.2, z: 3 };
    assert.deepEqual(keepInFrame(eye, at, FOV, mine, theirs), at);
  });

  test("looking up over your head: it tilts down just far enough to bring your shoulders in", () => {
    const at = { x: 0, y: 6, z: 3 }, kept = keepInFrame(eye, at, FOV, mine, theirs);
    assert.ok(tiltOf(kept) < tiltOf(at), "tilted down");
    const shoulders = Math.atan2(1.1 - eye.y, 3);
    assert.ok(shoulders - tiltOf(kept) > -FOV / 2, "shoulders on the frame");
    assert.ok(tiltOf(kept) > -0.3, "no further down than it must");
  });

  test("looking away to the side: it turns back to bring your head in", () => {
    const at = { x: 10, y: 1.5, z: -3 }, kept = keepInFrame(eye, at, FOV, mine, theirs);
    const yaw = Math.atan2(kept.x - eye.x, kept.z - eye.z);
    assert.ok(yaw < Math.PI / 2 && yaw > 0, `turned back toward you (${yaw})`);
  });
});
