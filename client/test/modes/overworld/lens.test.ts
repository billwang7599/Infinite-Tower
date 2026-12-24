import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { CLEAR } from "../../../src/modes/overworld/cameraRoom.js";
import { placeCamera } from "../../../src/modes/overworld/cameraPlace.js";
import { CAMERA_DISTANCE, CAMERA_PITCH } from "../../../src/modes/overworld/facing.js";
import { fovFor, LENS, orbitFor } from "../../../src/modes/overworld/lens.js";

const DEG = Math.PI / 180, { minTiles, startTiles, maxTiles } = CAMERA_DISTANCE;
const ZOOMS = [minTiles, 5, startTiles, 15, maxTiles];
const feet = { x: 0, y: 0, z: 0 };
const place = (viewRad: number, zoom: number) => {
  const orbit = orbitFor(viewRad, zoom);
  return placeCamera(feet, 0, viewRad, orbit, { ...CLEAR, pitchRad: orbit.pitchRad });
};
const tilts = (step: number) =>
  Array.from({ length: Math.floor((CAMERA_PITCH.maxRad - CAMERA_PITCH.minRad) / step) }, (_, i) => CAMERA_PITCH.maxRad - i * step);

describe("the overworld camera, with nothing in the way", () => {
  test("looks exactly where the player asked, at every tilt and zoom", () => {
    for (const zoom of ZOOMS) for (const t of tilts(DEG)) assert.ok(Math.abs(place(t, zoom).viewRad - t) < 1e-9, `${t / DEG}`);
  });

  test("never goes into the ground, however far up it looks", () => {
    for (const zoom of ZOOMS) {
      for (const t of tilts(DEG)) assert.ok(place(t, zoom).eye.y >= LENS.floorTiles - 1e-9, `${t / DEG}° at ${zoom}`);
    }
  });

  test("from straight down to the sky it moves smoothly: no jump in where it is or how fast it goes", () => {
    const step = 0.5 * DEG;
    for (const zoom of ZOOMS) {
      const eyes = tilts(step).map((t) => place(t, zoom).eye);
      const moves = eyes.slice(1).map((e, i) => ({ y: e.y - eyes[i]!.y, z: e.z - eyes[i]!.z }));
      moves.forEach((m) => assert.ok(Math.hypot(m.y, m.z) < zoom * 0.04, `${Math.hypot(m.y, m.z)} at ${zoom}`));
      moves.slice(1).forEach((m, i) => assert.ok(Math.hypot(m.y - moves[i]!.y, m.z - moves[i]!.z) < zoom * 0.012 + 0.03, `a jolt at ${zoom}, ${i}`));
    }
  });

  test("looking up it slides in along the ground to right behind them, and stays there", () => {
    for (const zoom of ZOOMS) {
      const level = -place(0, zoom).eye.z, up = -place(-40 * DEG, zoom).eye.z, sky = -place(CAMERA_PITCH.minRad, zoom).eye.z;
      assert.ok(up < level && up <= LENS.nearTiles + 0.01, `${up}`);
      assert.ok(sky <= up + 1e-9 && sky > LENS.nearTiles * 0.7, `${sky}`);
    }
  });

  test("looking all the way up, the horizon is out of the frame: it's all sky", () => {
    assert.ok(-CAMERA_PITCH.minRad > fovFor(CAMERA_PITCH.minRad) / 2);
  });

  test("from above it backs off a little; close up it turns round their head", () => {
    assert.ok(orbitFor(CAMERA_PITCH.maxRad, 10).distanceTiles > 12);
    assert.equal(orbitFor(CAMERA_PITCH.startRad, 10).distanceTiles, 10);
    assert.ok(orbitFor(0, minTiles).pivotTiles < orbitFor(0, maxTiles).pivotTiles);
  });
});
