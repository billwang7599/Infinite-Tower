import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  bulkShown, easeSeen, LENS_FADE, lensShown, LOCKED_THROUGH, lockedSeenGoal, SEE_THROUGH, seenGoal, toBox, TRUNK_FADE, trunkShown,
} from "../../../src/visuals/battle/occlusion.js";

// The close view's framing: the eye 2.1 m behind you and 0.65 m out over your right shoulder (+x right, +z ahead).
const me = { x: 0, y: 0.9, z: 0 };
const eye = { x: 0.65, y: 1.6, z: -2.1 };
const foe = { x: 1.2, y: 0.9, z: 3 };
const R = 0.4;
const seen = (other: { x: number; z: number }, lockedFoe: typeof foe | null = foe) =>
  seenGoal({ eye, me, other: { ...other, y: 0.9 }, otherRadiusM: R, foe: lockedFoe });

describe("other fighters go see-through when they stand in the close view's way", () => {
  test("one on the line from the eye to you is faded all the way", () => {
    assert.equal(seen({ x: 0.33, z: -1.05 }), SEE_THROUGH.alpha);
  });

  test("the audit's flanker, 0.9 m off your right shoulder, is mostly faded", () => {
    assert.ok(seen({ x: 0.9, z: 0 }) < 0.5, `${seen({ x: 0.9, z: 0 })}`);
  });

  test("one hiding the locked foe, nearer than it, is faded", () => {
    assert.equal(seen({ x: 0.95, z: 0.8 }), SEE_THROUGH.alpha);
  });

  test("one right by the lens is faded, even off both lines", () => {
    assert.equal(seen({ x: 1.4, z: -2.2 }), SEE_THROUGH.alpha);
  });

  test("one off to the side, or beyond you, or beyond the locked foe, stays whole", () => {
    assert.equal(seen({ x: -3, z: 1 }), 1);
    assert.equal(seen({ x: -0.4, z: 2.5 }), 1, "ahead of you, left of the foe");
    assert.equal(seen({ x: 1.5, z: 4.5 }), 1, "behind the locked foe");
    assert.equal(seen({ x: 0, z: -5 }), 1, "behind the camera");
  });

  test("unlocked, only your own line and the lens count", () => {
    assert.equal(seen({ x: 0.33, z: -1.05 }, null), SEE_THROUGH.alpha);
    assert.equal(seen({ x: 0.95, z: 0.8 }, null) > seen({ x: 0.95, z: 0.8 }), true);
  });

  test("the goal changes smoothly as a fighter steps out of the way: no jump", () => {
    let last = seen({ x: 0.33, z: -1.05 });
    for (let x = 0.33; x <= 3; x += 0.01) {
      const now = seen({ x, z: -1.05 });
      assert.ok(Math.abs(now - last) < 0.06, `a jump of ${Math.abs(now - last)} at x=${x}`);
      last = now;
    }
    assert.equal(last, 1);
  });
});

describe("the locked foe goes see-through only when it stands between the camera and you", () => {
  const at = (x: number, z: number) => ({ x, y: 0.9, z });

  test("circled round between the eye and you, its body is faded", () => {
    assert.ok(lockedSeenGoal(eye, me, at(0.33, -1.05), 0.5) < LOCKED_THROUGH.alpha + 0.01);
  });

  test("in front of you, at any distance and any side, it's whole: its wind-ups are never faded", () => {
    for (let deg = -90; deg <= 90; deg += 5) for (const m of [0.6, 0.85, 1.2, 2, 4]) for (const r of [0.45, 0.5, 0.85, 1.6]) {
      if (m < r + 0.3) continue;
      const a = (deg * Math.PI) / 180, p = at(Math.sin(a) * m, Math.cos(a) * m);
      assert.equal(lockedSeenGoal(eye, me, p, r), 1, `${deg}°, ${m} m, radius ${r}`);
    }
  });

  test("behind the camera, or well off to its side, it's whole", () => {
    assert.equal(lockedSeenGoal(eye, me, at(3, -1), 0.5), 1);
    assert.equal(lockedSeenGoal(eye, me, at(-2, -1), 0.5), 1);
  });

  test("circling round you, its goal changes smoothly", () => {
    let last = 1;
    for (let deg = 0; deg <= 360; deg++) {
      const a = (deg * Math.PI) / 180, now = lockedSeenGoal(eye, me, at(Math.sin(a) * 1.1, Math.cos(a) * 1.1), 0.5);
      assert.ok(Math.abs(now - last) < 0.06, `a jump of ${Math.abs(now - last)} at ${deg}°`);
      last = now;
    }
  });
});

describe("the eye in a fighter's trunk, all of it goes", () => {
  test("gone in it and near it, whole clear of it, smoothly between", () => {
    assert.equal(trunkShown(0), 0);
    assert.equal(trunkShown(TRUNK_FADE.goneM), 0);
    assert.equal(trunkShown(TRUNK_FADE.clearM), 1);
    for (let m = 0; m < 1; m += 0.01) assert.ok(trunkShown(m + 0.01) - trunkShown(m) < 0.04);
  });
});

describe("the fade eases, never pops", () => {
  test("from whole it takes a while to reach the goal, each frame a little; and comes back the same way", () => {
    let a = 1, frames = 0;
    while (a > SEE_THROUGH.alpha + 0.01) {
      const next = easeSeen(a, SEE_THROUGH.alpha, 1 / 60);
      assert.ok(a - next < 0.2, `a step of ${a - next}`);
      a = next;
      frames++;
    }
    assert.ok(frames >= 9 && frames <= 60, `faded in ${frames} frames`);
    for (let i = 0; i < 120; i++) a = easeSeen(a, 1, 1 / 60);
    assert.ok(a > 0.99, `back to ${a}`);
  });
});

describe("any part of a fighter right at the lens fades out", () => {
  const eyeFp = { x: 0, y: 1.5, z: 0.4 };
  const box = (cx: number, cy: number, cz: number, h = 0.1) => [
    { x: cx - h, y: cy - h, z: cz - h }, { x: cx + h, y: cy + h, z: cz + h },
  ] as const;

  test("a part around the eye is gone; one at sword's length is whole", () => {
    assert.equal(toBox(eyeFp, ...box(0, 1.5, 0.45)), 0);
    assert.equal(lensShown(eyeFp, ...box(0, 1.5, 0.45)), 0);
    assert.equal(lensShown(eyeFp, ...box(0, 1.5, 0.4 + LENS_FADE.goneM + 0.1 - 0.01)), 0);
    assert.equal(lensShown(eyeFp, ...box(0, 1.4, 1.6)), 1, "the locked foe's chest, a step away");
    assert.equal(lensShown(eyeFp, ...box(0.6, 1.3, 0.5)), 1, "an arm half a metre to your side");
  });

  test("it fades smoothly as a part comes in: no jump", () => {
    let last = 1;
    for (let z = 2; z >= 0.4; z -= 0.005) {
      const now = lensShown(eyeFp, ...box(0, 1.5, z));
      assert.ok(Math.abs(now - last) < 0.06, `a jump of ${Math.abs(now - last)} at z=${z}`);
      last = now;
    }
    assert.equal(last, 0);
  });
});

test("a thick part (a giant's arm) fades from further off than a thin one, and as smoothly", () => {
  assert.equal(bulkShown(LENS_FADE.clearM, 0.1), 1);
  assert.equal(bulkShown(LENS_FADE.goneM, 0.1), 0);
  assert.ok(bulkShown(0.4, 0.5) < 0.1 && bulkShown(1.1, 2) === 1);
  for (let m = 0; m < 1.5; m += 0.01) assert.ok(bulkShown(m + 0.01, 0.5) - bulkShown(m, 0.5) < 0.06);
});
