import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { CLEAR, ROOM, type CameraRoom } from "../../../src/modes/overworld/cameraRoom.js";
import { cameraSteady, STEADY } from "../../../src/modes/overworld/cameraSteady.js";

const PITCH = 0.87, FAR = 12;
const tight: CameraRoom = { pitchRad: 1.35, distanceTiles: ROOM.nearTiles, shiftTiles: 0.5 };

/** Plays `room` of the time for `seconds`, and gives the camera at each frame. */
function play(room: (t: number) => CameraRoom, seconds: number, fps = 60, pitch: (t: number) => number = () => PITCH) {
  const steady = cameraSteady(), out: (CameraRoom & { t: number })[] = [];
  steady.step(CLEAR, { pitchRad: pitch(0), distanceTiles: FAR }, 0, true);
  for (let i = 1; i <= seconds * fps; i++) out.push({ t: i / fps, ...steady.step(room(i / fps), { pitchRad: pitch(i / fps), distanceTiles: FAR }, 1 / fps, false) });
  return out;
}

describe("the camera, steady while it makes room", () => {
  test("in the open it is exactly where the player put it", () => {
    for (const c of play(() => CLEAR, 1)) {
      assert.equal(c.pitchRad, PITCH);
      assert.ok(Math.abs(c.distanceTiles - FAR) < 1e-9);
      assert.equal(c.shiftTiles, 0);
    }
  });

  test("a post walked past doesn't move it", () => {
    for (const c of play((t) => (t > 0.5 && t < 0.5 + STEADY.briefTime * 0.8 ? tight : CLEAR), 2)) {
      assert.ok(Math.abs(c.distanceTiles - FAR) < 1e-9, `at ${c.t}`);
    }
  });

  test("comes in within a second, only ever inward, with no jolt", () => {
    const run = play(() => tight, 1.5), last = run.at(-1)!;
    assert.ok(run.find((c) => c.t >= 0.9)!.distanceTiles < ROOM.nearTiles * 1.15);
    assert.ok(Math.abs(last.pitchRad - tight.pitchRad) < 0.02);
    let before: number = FAR, step = 0;
    for (const c of run) {
      const now = Math.log(before / c.distanceTiles);
      assert.ok(now >= -1e-9, "went back out on its way in");
      assert.ok(Math.abs(now - step) < 0.03, `a jolt at ${c.t}`);
      before = c.distanceTiles;
      step = now;
    }
  });

  test("a gap between two houses doesn't send it out and in again", () => {
    const run = play((t) => (t > 2 && t < 2 + STEADY.holdTime * 0.9 ? CLEAR : tight), 4);
    for (const c of run.filter((r) => r.t > 1.9)) assert.ok(c.distanceTiles < ROOM.nearTiles * 1.02, `out at ${c.t}`);
  });

  test("once clear it goes all the way back to the player's own view", () => {
    const last = play((t) => (t < 1.5 ? tight : CLEAR), 8).at(-1)!;
    assert.ok(Math.abs(last.distanceTiles - FAR) < 0.05 && Math.abs(last.pitchRad - PITCH) < 1e-3 && last.shiftTiles < 1e-3);
  });

  test("the same at 30 and 144 frames a second", () => {
    const room = (t: number) => (t < 1 ? tight : CLEAR);
    const at = (fps: number, t: number) => play(room, 3, fps).find((c) => c.t >= t - 1e-9)!.distanceTiles;
    for (const t of [0.5, 1, 2, 3]) assert.ok(Math.abs(at(30, t) - at(144, t)) < 0.6, `at ${t}: ${at(30, t)}, ${at(144, t)}`);
  });

  test("tilting while it's risen leaves it at the angle it needs, and tilting in the open is never slowed", () => {
    const tilting = play(() => tight, 3, 60, (t) => (t < 2 ? PITCH : PITCH + (t - 2) * 0.3));
    for (const c of tilting.filter((r) => r.t > 1.9)) assert.ok(Math.abs(c.pitchRad - tight.pitchRad) < 0.02, `at ${c.t}`);
    const down = (t: number) => PITCH - t * 0.3;
    for (const c of play(() => CLEAR, 1, 60, down)) assert.equal(c.pitchRad, down(c.t));
  });

  test("zoomed by the player while something is in the way, it stays as near as it has to be", () => {
    const steady = cameraSteady(), at = (distanceTiles: number, dt: number, fresh = false) =>
      steady.step(tight, { pitchRad: PITCH, distanceTiles }, dt, fresh).distanceTiles;
    at(FAR, 0, true);
    for (let d = FAR; d < 20; d += 0.2) assert.ok(Math.abs(at(d, 1 / 60) - ROOM.nearTiles) < 1e-6, `out at ${d}`);
  });

  test("a fresh start is there at once", () => {
    const c = cameraSteady().step(tight, { pitchRad: PITCH, distanceTiles: FAR }, 0, true);
    assert.ok(Math.abs(c.distanceTiles - tight.distanceTiles) < 1e-9 && Math.abs(c.pitchRad - tight.pitchRad) < 1e-9);
  });
});
