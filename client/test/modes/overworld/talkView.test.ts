import assert from "node:assert/strict";
import { test } from "node:test";
import { CAMERA_PITCH } from "../../../src/modes/overworld/facing.js";
import { fovFor } from "../../../src/modes/overworld/lens.js";
import { pairOf, TALK, TalkEase, talkFov, talkPitch } from "../../../src/modes/overworld/talkView.js";
import { BETWEEN_SHARE } from "../../../src/ui/dialogue/fit.js";

const ME = { x: 0, z: 0 }, START = CAMERA_PITCH.startRad;
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a}, not ${b}`);

test("the pair is measured from the camera's side, whichever way it's turned", () => {
  const north = pairOf(ME, { x: 2, z: 0 }, 0), east = pairOf(ME, { x: 2, z: 0 }, Math.PI / 2);
  near(north.acrossTiles, 2);
  near(north.deepTiles, 0);
  near(east.acrossTiles, 0);
  near(east.deepTiles, 2);
  assert.deepEqual(north.middle, { x: 1, z: 0 });
});

test("side by side the view keeps your angle; in line it looks down more, but never less than you do", () => {
  near(talkPitch(START, pairOf(ME, { x: 2, z: 0 }, 0)), START);
  near(talkPitch(START, pairOf(ME, { x: 0, z: 2 }, 0)), TALK.inLineRad);
  near(talkPitch(1.2, pairOf(ME, { x: 0, z: 2 }, 0)), 1.2);
  near(talkPitch(-1, pairOf(ME, { x: 2, z: 0 }, 0)), TALK.leastRad);
});

test("both of you fit between the busts from as near as a wall leaves the camera", () => {
  for (const at of [{ x: 2, z: 0 }, { x: 0, z: 2 }, { x: 1.4, z: 1.4 }]) for (const distance of [4.5, 6, 10]) {
    const pair = pairOf(ME, at, 0), pitch = talkPitch(START, pair), { pivotTiles } = TALK;
    const fov = talkFov(fovFor(pitch), pair, distance, pitch, pivotTiles);
    const nearer = distance - (pair.deepTiles / 2) * Math.cos(pitch);
    const across = (pair.acrossTiles + TALK.personTiles) / (2 * Math.tan(fov / 2) * nearer);
    assert.ok(across <= BETWEEN_SHARE, `${across} of the height, ${distance} off`);
    const feet = pivotTiles * Math.cos(pitch) + (pair.deepTiles / 2) * Math.sin(pitch);
    // At 720 px the box's top is 204 px under the view's middle.
    assert.ok(feet / (2 * Math.tan(fov / 2) * nearer) <= 204 / 720, `feet, ${distance} off`);
    assert.ok(fov >= fovFor(pitch) && fov <= TALK.mostFovRad);
  }
});

test("with room enough the view is no wider than ever", () => {
  const pair = pairOf(ME, { x: 1.7, z: 0 }, 0);
  near(talkFov(fovFor(START), pair, 10, START, 1.35), fovFor(START));
});

test("it eases in, holds, and eases back to you once the talk is over", () => {
  const ease = new TalkEase(), them = { x: 2, z: 0 }, run = (who: typeof them | null, seconds: number) => {
    let last: ReturnType<TalkEase["step"]> = null;
    for (let t = 0; t < seconds; t += 1 / 60) last = ease.step(who, ME, 1 / 60, false);
    return last;
  };
  assert.equal(ease.step(null, ME, 1 / 60, false), null);
  const first = ease.step(them, ME, 1 / 60, false)!.share;
  assert.ok(first > 0 && first < 0.05, `${first}`);
  assert.ok(run(them, 2)!.share > 0.99);
  const leaving = ease.step(null, ME, 1 / 60, false)!;
  assert.ok(leaving.share > 0.9 && leaving.them === them);
  assert.equal(run(null, 3), null);
});

test("carried far off mid-talk, the view goes with you at once", () => {
  const ease = new TalkEase();
  for (let i = 0; i < 120; i++) ease.step({ x: 2, z: 0 }, ME, 1 / 60, false);
  assert.ok((ease.step(null, { x: 60, z: 0 }, 1 / 60, false)?.share ?? 0) === 0);
});
