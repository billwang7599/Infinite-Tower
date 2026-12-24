import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  cameraRoom, CLEAR, ROOM, roomAhead, seenPoint, type CameraRoom, type Solid,
} from "../../../src/modes/overworld/cameraRoom.js";
import { CAMERA_PIVOT_TILES } from "../../../src/modes/overworld/facing.js";

const DEG = Math.PI / 180;
// The walker at the origin, the camera to the south of them (-z), as it starts out.
const feet = { x: 0, z: 0 }, south = { x: 0, z: -1 }, start = { pitchRad: 50 * DEG, distanceTiles: 21 };
/** A wall right across the way, its near face `gap` south of the walker. */
const wall = (gap: number, topY: number, thick = 1): Solid => ({ rect: { x: -10, z: -gap - thick, w: 20, h: thick }, topY });
const room = (solids: Solid[], wish = start) => cameraRoom(solids, feet, south, wish);

/** The eye, from the side: out south, and up. */
const eyeOf = (r: CameraRoom) => ({
  out: r.distanceTiles * Math.cos(r.pitchRad) - r.shiftTiles,
  up: CAMERA_PIVOT_TILES + r.distanceTiles * Math.sin(r.pitchRad),
});
/** The wall is crossed by neither the eye nor the line from it to the walker's seen. */
function sees(r: CameraRoom, gap: number, topY: number): boolean {
  const eye = eyeOf(r), seen = seenPoint(gap);
  if (eye.out <= gap) return true;
  const upAtFace = seen.up + ((eye.up - seen.up) * (gap - seen.out)) / (eye.out - seen.out);
  return upAtFace >= topY - 1e-6;
}

describe("the room the camera has", () => {
  test("with nothing in the way, nothing changes", () => {
    assert.deepEqual(room([]), CLEAR);
    assert.deepEqual(room([wall(-3, 5)]), CLEAR, "a wall on their far side");
    assert.deepEqual(room([{ rect: { x: 1, z: -9, w: 4, h: 9 }, topY: 20 }]), CLEAR, "a wall beside them");
    assert.deepEqual(room([wall(4, 2.4)]), CLEAR, "a wall it looks over already");
    assert.deepEqual(room([wall(0.4, 0.2)]), CLEAR, "a kerb");
    assert.deepEqual(room([wall(16, 40)]), CLEAR, "a tower behind the camera");
  });

  test("with room in front of a tall thing, it only comes in, along its own line, and stops short of it", () => {
    const r = room([wall(8, 20)]);
    assert.ok(Math.abs(r.pitchRad - start.pitchRad) < 1e-9);
    assert.equal(r.shiftTiles, 0);
    assert.ok(Math.abs(eyeOf(r).out - (8 - ROOM.marginTiles)) < 1e-6);
  });

  test("against a wall it comes in near and rises until they're in sight, wherever they stand and however tall it is", () => {
    for (const topY of [2.4, 3, 4.5, 6, 12, 28]) {
      for (let gap = 0.3; gap < 14; gap += 0.05) {
        const r = room([wall(gap, topY)]), at = `${topY} high, ${gap.toFixed(2)} away`;
        if (r === CLEAR) continue;
        assert.ok(sees(r, gap, topY), `${at}: hidden`);
        assert.ok(r.distanceTiles >= ROOM.nearTiles - 1e-9, `${at}: too near`);
        assert.ok(r.pitchRad >= start.pitchRad && r.pitchRad <= ROOM.maxPitchRad + 1e-9, `${at}: tilt`);
        assert.ok(r.shiftTiles >= 0 && r.shiftTiles < 1.5, `${at}: shift ${r.shiftTiles}`);
      }
    }
  });

  test("right against a city wall it has come in all the way", () => {
    assert.ok(Math.abs(room([wall(0.3, 3)]).distanceTiles - ROOM.nearTiles) < 1e-6);
  });

  test("under the eaves of the house they stand against, it looks down from their other side", () => {
    const r = room([wall(-0.02, 3)]);
    assert.ok(eyeOf(r).out < 0.1 && eyeOf(r).out > -0.3, `${eyeOf(r).out}`);
  });

  test("never turns down what the player tilted themselves", () => {
    const steep = { pitchRad: 80 * DEG, distanceTiles: 21 };
    assert.ok(room([wall(0.3, 28)], steep).pitchRad >= steep.pitchRad);
    const low = { pitchRad: 12 * DEG, distanceTiles: 21 };
    assert.ok(sees(room([wall(2, 3)], low), 2, 3));
  });

  test("zoomed all the way in by the player, it still sees them past a wall, and comes no nearer", () => {
    for (let gap = 0.3; gap < 5; gap += 0.1) {
      const r = room([wall(gap, 3.8)], { ...start, distanceTiles: 7 });
      if (r === CLEAR) continue;
      const distanceTiles = Math.min(7, r.distanceTiles);
      assert.ok(sees({ ...r, distanceTiles }, gap, 3.8) && distanceTiles === 7, `${gap}`);
    }
  });

  test("terraces one behind another: past all of them", () => {
    const steps = [wall(1, 1.2, 2), wall(3, 2.4, 2), wall(5, 3.6, 2), wall(7, 4.8, 9)];
    const r = room(steps, { pitchRad: 20 * DEG, distanceTiles: 21 });
    for (const [gap, topY] of [[1, 1.2], [3, 2.4], [5, 3.6], [7, 4.8]] as const) assert.ok(sees(r, gap, topY), `${topY}`);
  });

  test("walking toward a wall, it makes room before they get there; walking off, it waits till they're clear", () => {
    const solids = [wall(0, 3.8)], at = (z: number) => ({ x: 0, z });
    // In the open at 3 tiles from it, hidden at 1.
    assert.deepEqual(cameraRoom(solids, at(3.4), south, start), CLEAR);
    assert.deepEqual(roomAhead(solids, at(3.4), at(3.4), south, start), CLEAR, "standing");
    assert.ok(roomAhead(solids, at(3.8), at(3.3), south, start).pitchRad > start.pitchRad, "walking to it");
    assert.ok(roomAhead(solids, at(1), at(3.4), south, start).pitchRad > start.pitchRad, "walking off");
  });

  test("turned any way it sees a wall the same", () => {
    const west = cameraRoom([{ rect: { x: -1.8, z: -10, w: 1, h: 20 }, topY: 3 }], feet, { x: -1, z: 0 }, start);
    assert.deepEqual(west, room([wall(0.8, 3)]));
  });
});
