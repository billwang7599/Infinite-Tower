import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { STEEPEST_LOOK_RAD } from "../../../src/modes/battle/camera.js";
import { arena, BOAR, KOBOLD, lookOf, ME, onFrame, RADIUS_M, toHead, type Kind, type Scene } from "./wallview.harness.js";

// At the arena's edge with the foe close, swapping the eye to your other side swung it up over you to a near
// straight-down view for about a second (86°). The fight's view is For Honor's, behind you at shoulder height: the
// look tilts down at most STEEPEST_LOOK_RAD, and further only as far as keeping you and the foe on the frame needs
// (pinned right at the wall, with the eye straight over you, that is still steep: PINNED_MOST_RAD).

const DEG = Math.PI / 180;
/** Pinned to the wall, the eye over you can't keep you on the frame from a shallower tilt than this. */
const PINNED_MOST_RAD = 72 * DEG;
const down = (s: Scene) => Math.asin(-lookOf(s.view).y);
const shown = (s: Scene, y: number, at: Scene["me"]) => {
  const f = onFrame(s.view, { ...at, y });
  return !!f && Math.abs(f.across) < 1 && Math.abs(f.up) < 1;
};

/** Settled at spot `k` round the wall, `wallM` in from it, the foe `foeM` in front `sideRad` off straight in. */
function settled(kind: Kind, k: number, wallM: number, foeM: number, sideRad: number): Scene {
  const s = arena(kind);
  s.place((k / 6) * 2 * Math.PI + 0.1, wallM, foeM, sideRad);
  for (let i = 0; i < 240; i++) s.frame();
  return s;
}

/** Each frame's checks; returns the most frames in a row with you or the foe off screen. */
function watch(s: Scene, what: string, step: (i: number) => void, frames: number, mostDown: number, jumps = true): number {
  let run = 0, most = 0, lastEye = { ...s.view.eye };
  for (let i = 0; i <= frames; i++) {
    step(i);
    s.frame();
    assert.ok(down(s) <= mostDown + 1e-6, `${what} frame ${i}: looks ${(down(s) / DEG).toFixed(1)}° down`);
    assert.ok(toHead(s.view.eye, s.me) >= 0.9, `${what} frame ${i}: the eye in your head`);
    assert.ok(Math.hypot(s.view.eye.x, s.view.eye.z) <= RADIUS_M - 0.15 + 1e-9, `${what} frame ${i}: the eye out past the wall`);
    const jump = Math.hypot(s.view.eye.x - lastEye.x, s.view.eye.y - lastEye.y, s.view.eye.z - lastEye.z);
    assert.ok(!jumps || jump < 0.35, `${what} frame ${i}: the eye jumped ${jump.toFixed(2)} m`);
    lastEye = { ...s.view.eye };
    const floor = s.me.y - ME.center, foeFloor = s.foe.y - s.kind.center;
    const off = !shown(s, floor + ME.height, s.me) || !shown(s, foeFloor + s.kind.height * 0.6, s.foe);
    run = off ? run + 1 : 0;
    most = Math.max(most, run);
  }
  return most;
}

describe("the fight's view never looks near straight down at the arena's edge", () => {
  test("strafing along the wall past a close foe: under the cap, you and it lost a quarter of a second at most", () => {
    for (const [kind, foes] of [[KOBOLD, [1, 1.5, 2, 3, 5, 8]], [BOAR, [2, 3, 5]]] as [Kind, number[]][]) {
      for (const foeM of foes) for (const wallM of [0.36, 1, 2]) for (let k = 0; k < 6; k++) for (const dir of [1, -1]) {
        const s = settled(kind, k, wallM, foeM, 0), foe = { ...s.foe }, a = (k / 6) * 2 * Math.PI + 0.1, out = RADIUS_M - wallM;
        const what = `${kind.height} m foe ${foeM} m, ${wallM} m in, spot ${k}, way ${dir}`;
        const lost = watch(s, what, (i) => {
          const b = a + (dir * Math.min(1, i / 90) * 3) / out;
          Object.assign(s.me, { x: Math.sin(b) * out, z: Math.cos(b) * out });
          Object.assign(s.foe, foe);
        }, 150, wallM < 0.5 ? PINNED_MOST_RAD : STEEPEST_LOOK_RAD + 1 * DEG);
        assert.ok(lost <= 15, `${what}: off screen ${lost} frames in a row`);
      }
    }
  });

  // (The foe swinging 140° round you in a second outruns the eye's own pace, so it may jump; the giant towering over
  // you is left out: craned under it, keeping it on the frame needs the steep look.)
  test("the foe stepping round you along the wall (the eye swaps sides over you): under the cap", () => {
    for (const [kind, foes] of [[KOBOLD, [1, 2, 3]], [BOAR, [3]]] as [Kind, number[]][]) {
      for (const foeM of foes) for (let k = 0; k < 6; k++) for (const dir of [1, -1]) {
        const a = (k / 6) * 2 * Math.PI + 0.1, s = settled(kind, k, 0.36, foeM, -dir * 70 * DEG);
        watch(s, `${kind.height} m foe ${foeM} m, spot ${k}, way ${dir}`, (i) => s.place(a, 0.36, foeM, dir * Math.min(1, i / 90) * 140 * DEG - dir * 70 * DEG), 150, PINNED_MOST_RAD, false);
      }
    }
  });

  test("standing anywhere round the edge, the view's own tilt is untouched (well under the cap)", () => {
    for (const foeM of [1, 2, 5]) for (const side of [-40, 0, 40]) {
      const s = settled(KOBOLD, 2, 0.36, foeM, side * DEG);
      assert.ok(down(s) < 40 * DEG, `foe ${foeM} m ${side}°: ${(down(s) / DEG).toFixed(1)}° down`);
    }
  });
});
