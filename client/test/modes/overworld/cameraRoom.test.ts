import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { placeCamera } from "../../../src/modes/overworld/cameraPlace.js";
import {
  cameraRoom, CLEAR, nearFor, ROOM, roomAhead, seenPoint, viewPitch, type CameraRoom, type Solid,
} from "../../../src/modes/overworld/cameraRoom.js";
import { CAMERA_DISTANCE, CAMERA_PITCH } from "../../../src/modes/overworld/facing.js";
import { fovFor, orbitFor } from "../../../src/modes/overworld/lens.js";

const DEG = Math.PI / 180;
// The walker at the origin, the camera to the south of them (-z), as it starts out.
const feet = { x: 0, z: 0 }, south = { x: 0, z: -1 };
const START = orbitFor(CAMERA_PITCH.startRad, CAMERA_DISTANCE.startTiles), HIGH = orbitFor(50 * DEG, CAMERA_DISTANCE.maxTiles);
/** A wall right across the way, its near face `gap` south of the walker. */
const wall = (gap: number, topY: number, thick = 1): Solid => ({ rect: { x: -10, z: -gap - thick, w: 20, h: thick }, topY });
const room = (solids: Solid[], wish = START) => cameraRoom(solids, feet, south, wish);
const tilted = (deg: number, zoom: number = CAMERA_DISTANCE.startTiles) => orbitFor(deg * DEG, zoom);

/** The eye, from the side: out south, and up. */
function eyeOf(r: CameraRoom, wish = START) {
  const pitchRad = Math.max(r.pitchRad, wish.pitchRad), dist = Math.min(r.distanceTiles, wish.distanceTiles);
  return { out: dist * Math.cos(pitchRad) - r.shiftTiles, up: wish.pivotTiles + dist * Math.sin(pitchRad) };
}
/** The wall is crossed by neither the eye nor the line from it to the walker's seen. */
function sees(r: CameraRoom, gap: number, topY: number, wish = START): boolean {
  const eye = eyeOf(r, wish), seen = seenPoint(gap, wish.pitchRad);
  if (eye.out <= gap) return true;
  return seen.up + ((eye.up - seen.up) * (gap - seen.out)) / (eye.out - seen.out) >= topY - 1e-6;
}

describe("the room the camera has", () => {
  test("with nothing in the way, nothing changes", () => {
    for (const wish of [START, HIGH, tilted(0), tilted(-50)]) {
      assert.deepEqual(room([], wish), CLEAR);
      assert.deepEqual(room([wall(-3, 5)], wish), CLEAR, "a wall on their far side");
      assert.deepEqual(room([{ rect: { x: 1, z: -9, w: 4, h: 9 }, topY: 20 }], wish), CLEAR, "a wall beside them");
      assert.deepEqual(room([wall(0.4, 0.2)], wish), CLEAR, "a kerb");
      assert.deepEqual(room([wall(22, 40)], wish), CLEAR, "a tower behind the camera");
    }
    assert.deepEqual(room([wall(4, 2.4)], HIGH), CLEAR, "a wall it looks over already");
  });

  test("with room in front of a tall thing, it only comes in, along its own line, and stops short of it", () => {
    for (const wish of [START, tilted(0), tilted(30), HIGH]) {
      const r = room([wall(6, 30)], wish);
      assert.ok(Math.abs(r.pitchRad - wish.pitchRad) < 1e-9);
      assert.equal(r.shiftTiles, 0);
      assert.ok(Math.abs(eyeOf(r, wish).out - (6 - ROOM.marginTiles)) < 1e-6);
    }
  });

  test("with a couple of tiles behind them the view doesn't turn down at all", () => {
    for (const topY of [3, 6, 28]) assert.equal(viewPitch(START.pitchRad, room([wall(2.5, topY)]).pitchRad), START.pitchRad);
  });

  test("they're in sight past a wall, wherever they stand, however tall it is and however the player looks", () => {
    for (const wish of [tilted(-60), tilted(-10), tilted(0), START, tilted(30), HIGH, tilted(16, 3), tilted(16, 21)]) {
      for (const topY of [1, 2.4, 3, 4.5, 6, 12, 28]) {
        for (let gap = 0.3; gap < 14; gap += 0.05) {
          const r = room([wall(gap, topY)], wish), at = `${topY} high, ${gap.toFixed(2)} away, ${(wish.pitchRad / DEG).toFixed()}°`;
          if (r === CLEAR) continue;
          assert.ok(sees(r, gap, topY, wish), `${at}: hidden`);
          assert.ok(r.distanceTiles >= Math.min(ROOM.nearTiles, wish.distanceTiles) - 1e-9, `${at}: too near`);
          assert.ok(r.pitchRad >= wish.pitchRad && r.pitchRad <= ROOM.maxPitchRad + 1e-9, `${at}: tilt`);
          assert.ok(r.shiftTiles >= 0 && r.shiftTiles < 1.5, `${at}: shift ${r.shiftTiles}`);
        }
      }
    }
  });

  test("right against a city wall the walker is still in the frame, and the view well short of straight down", () => {
    const r = room([wall(0.3, 6)]), drawn = { ...r, pitchRad: Math.max(r.pitchRad, START.pitchRad) };
    const { eye, viewRad } = placeCamera({ x: 0, y: 0, z: 0 }, 0, START.pitchRad, START, drawn);
    const toHead = Math.atan2(eye.y - 1.2, -eye.z);
    assert.ok(toHead - viewRad < fovFor(viewRad) / 2, `${toHead / DEG} ${viewRad / DEG}`);
    assert.ok(viewRad < 72 * DEG, `${viewRad / DEG}`);
  });

  test("looking up with a wall behind them still looks up", () => {
    const wish = tilted(-50), r = room([wall(0.4, 6)], wish);
    assert.ok(viewPitch(-50 * DEG, Math.max(r.pitchRad, wish.pitchRad)) < -40 * DEG);
  });

  test("under the eaves of the house they stand against, it is out from the wall", () => {
    assert.ok(Math.abs(eyeOf(room([wall(-0.02, 3)])).out) < 0.3);
  });

  test("never turns down what the player tilted themselves", () => {
    const steep = tilted(82);
    assert.ok(room([wall(0.3, 28)], steep).pitchRad >= steep.pitchRad);
  });

  test("a gate's arch: seen through from low, stopped under from where its top would hide them", () => {
    const arch = (gap: number, thick = 1.7): Solid => ({ ...wall(gap, 6, thick), bottomY: 2.8 });
    assert.deepEqual(room([arch(0.5)]), CLEAR, "just out of the gate, the line passes under it");
    assert.deepEqual(room([arch(-1)]), CLEAR, "in the gate");
    assert.deepEqual(room([arch(4)], tilted(0)), CLEAR, "level");
    const further = room([arch(4)]);
    assert.ok(eyeOf(further).out <= 4 + 1e-6 && further.distanceTiles > 2 && further.pitchRad === -Infinity);
    assert.deepEqual(room([arch(-0.8)], HIGH), CLEAR, "under it from above: it opens instead");
  });

  test("terraces one behind another: past all of them", () => {
    const steps = [wall(1, 1.2, 2), wall(3, 2.4, 2), wall(5, 3.6, 2), wall(7, 4.8, 9)], wish = tilted(20, 21);
    const r = room(steps, wish);
    for (const [gap, topY] of [[1, 1.2], [3, 2.4], [5, 3.6], [7, 4.8]] as const) assert.ok(sees(r, gap, topY, wish), `${topY}`);
  });

  test("walking toward a wall, it makes room before they get there; walking off, it waits till they're clear", () => {
    const solids = [wall(0, 3.8)], at = (z: number) => ({ x: 0, z });
    const far = (r: CameraRoom) => Math.min(r.distanceTiles, START.distanceTiles);
    const standing = far(roomAhead(solids, at(4), at(4), south, START));
    assert.ok(far(roomAhead(solids, at(4.5), at(4), south, START)) < standing - 0.5, "walking to it");
    assert.ok(far(roomAhead(solids, at(3), at(4), south, START)) < standing - 0.5, "walking off");
  });

  test("turned any way it sees a wall the same", () => {
    const west = cameraRoom([{ rect: { x: -1.8, z: -10, w: 1, h: 20 }, topY: 3 }], feet, { x: -1, z: 0 }, START);
    assert.deepEqual(west, room([wall(0.8, 3)]));
  });

  test("it comes no nearer than a body's length, further off the higher it is", () => {
    assert.ok(nearFor(0) >= 2 && nearFor(ROOM.maxPitchRad) > nearFor(30 * DEG));
  });
});
