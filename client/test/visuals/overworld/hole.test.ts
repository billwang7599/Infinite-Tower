import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { cutShare, easeOpen, eyeInside, HOLE, holeAim, inFaceOf, nearCut } from "../../../src/visuals/overworld/hole.js";

// The walker at the origin, the camera up and behind them (+z), as the overworld's view is.
const feet = { x: 0, y: 0, z: 0 }, at = holeAim(feet), eye = { x: 0, y: 9, z: 12 };
/** A point on the line from the eye to the walker's middle, `share` of the way along. */
const along = (share: number) => ({
  x: eye.x + (at.x - eye.x) * share, y: eye.y + (at.y - eye.y) * share, z: eye.z + (at.z - eye.z) * share,
});

describe("the hole round a hidden walker", () => {
  test("cuts all of what lies on the line from the eye to them, while it's open", () => {
    for (const share of [0.2, 0.5, 0.8, 0.9]) assert.equal(cutShare(along(share), eye, at, 1), 1, `at ${share}`);
  });

  test("cuts nothing while closed", () => {
    for (const share of [0.2, 0.5, 0.9]) assert.equal(cutShare(along(share), eye, at, 0), 0);
  });

  test("never cuts what lies behind the walker, or what they stand right against", () => {
    assert.equal(cutShare(along(1.3), eye, at, 1), 0);
    assert.equal(cutShare({ x: 0, y: 1, z: -0.5 }, eye, at, 1), 0, "a wall at their back");
    assert.equal(cutShare(at, eye, at, 1), 0, "at the walker");
  });

  test("never cuts beside them, out of the way of the view", () => {
    assert.equal(cutShare({ x: 2, y: 1, z: 1 }, eye, at, 1), 0);
    assert.equal(cutShare({ x: -1.5, y: 0.6, z: 2 }, eye, at, 1), 0);
  });

  test("never cuts behind the eye", () => {
    assert.equal(cutShare({ x: 0, y: 10, z: 14 }, eye, at, 1), 0);
  });

  test("its edge is soft: the cut thins out from the middle to nothing", () => {
    const mid = along(0.7), side = (x: number) => cutShare({ ...mid, x }, eye, at, 1);
    const r = HOLE.halfWidthTiles * 0.7;
    assert.equal(side(0), 1);
    assert.ok(side(r * 0.75) > 0 && side(r * 0.75) < 1, `half way out: ${side(r * 0.75)}`);
    assert.equal(side(r * 1.01), 0);
  });

  test("is about a walker's size on screen, however far the camera", () => {
    const far = { x: 0, y: 27, z: 36 };
    const mid = (from: typeof eye, share: number) => ({
      x: from.x + (at.x - from.x) * share, y: from.y + (at.y - from.y) * share, z: from.z + (at.z - from.z) * share,
    });
    // A point a hole's width off the line at half way is at the hole's edge, near or far.
    const halfWay = HOLE.halfWidthTiles / 2;
    assert.equal(cutShare({ ...mid(eye, 0.5), x: halfWay * 1.01 }, eye, at, 1), 0);
    assert.equal(cutShare({ ...mid(far, 0.5), x: halfWay * 1.01 }, far, at, 1), 0);
  });

  test("wide open (the camera inside the building), it cuts everything nearer than the walker, not only round them", () => {
    const off = { ...along(0.5), x: 6 };
    assert.equal(cutShare(off, eye, at, 1), 0, "narrow");
    assert.equal(cutShare(off, eye, at, 1, 1), 1, "wide");
    assert.equal(cutShare({ x: 6, y: 1, z: -2 }, eye, at, 1, 1), 0, "still nothing behind them");
    assert.equal(cutShare(off, eye, at, 0, 1), 0, "nor while shut");
  });

  test("works looking straight down", () => {
    const above = { x: 0, y: 20, z: 0 };
    assert.equal(cutShare({ x: 0, y: 5, z: 0 }, above, at, 1), 1);
  });
});

describe("easing the hole", () => {
  test("opens and closes over a few frames, not at once", () => {
    const once = easeOpen(0, 1, 1 / 60);
    assert.ok(once > 0 && once < 0.5);
  });

  test("closes all the way, to exactly shut, and opens all the way", () => {
    let open = 1;
    for (let i = 0; i < 120; i++) open = easeOpen(open, 0, 1 / 60);
    assert.equal(open, 0);
    for (let i = 0; i < 120; i++) open = easeOpen(open, 1, 1 / 60);
    assert.equal(open, 1);
  });

  test("a long frame lands on where it's going", () => {
    assert.equal(easeOpen(1, 0, 2), 0);
  });
});

describe("the camera inside a building", () => {
  const tower = { min: { x: -8, y: -8, z: 5 }, max: { x: 8, y: 20, z: 13 } };

  test("inside a part's box, or brushing its face, counts", () => {
    assert.equal(eyeInside(tower, { x: 0, y: 16, z: 9 }), true);
    assert.equal(eyeInside(tower, { x: 0, y: 16, z: 4.9 }), true, "a hair outside its face, inside the near plane's reach");
    assert.equal(eyeInside(tower, { x: 0, y: 20.1, z: 9 }), true, "just over its top");
  });

  test("clear of it, over it, or beside it doesn't", () => {
    assert.equal(eyeInside(tower, { x: 0, y: 16, z: 3 }), false);
    assert.equal(eyeInside(tower, { x: 0, y: 22, z: 9 }), false);
    assert.equal(eyeInside(tower, { x: 10, y: 16, z: 9 }), false);
  });
});

describe("a tree in the camera's face", () => {
  const crown = { min: { x: -1, y: 1, z: -1 }, max: { x: 1, y: 3, z: 1 } };

  test("is gone right by the eye and whole a little way off, thinning between", () => {
    assert.equal(nearCut(0.5), 1);
    assert.equal(nearCut(HOLE.nearWholeTiles), 0);
    assert.ok(nearCut(1.9) > 0.2 && nearCut(1.9) < 0.8);
  });

  test("counts once any of its box is that near", () => {
    assert.ok(inFaceOf(crown, { x: 0, y: 2, z: 0 }));
    assert.ok(inFaceOf(crown, { x: 3, y: 2, z: 0 }));
    assert.ok(!inFaceOf(crown, { x: 0, y: 2, z: 5 }));
  });
});
