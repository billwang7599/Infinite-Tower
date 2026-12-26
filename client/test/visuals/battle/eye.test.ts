import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Scene, UniversalCamera, Vector3 } from "@babylonjs/core";
import { eyeTurn, placeEye, type EyeTurn } from "../../../src/visuals/battle/eye.js";

const DEG = Math.PI / 180;
const LEVEL: EyeTurn = { pitchRad: 0, yawRad: 0 };

/** How far the drawn picture is turned off level about the way it looks (radians), the right side raised. */
function rollOf(camera: UniversalCamera): number {
  const world = camera.getViewMatrix().clone().invert();
  const right = Vector3.TransformNormal(Vector3.Right(), world), up = Vector3.TransformNormal(Vector3.Up(), world);
  return Math.atan2(right.y, up.y);
}

/** Circling a target 3 m away, the eye 0.6 m above it (looking down at it), at `yaw`. */
function circle(camera: UniversalCamera, yaw: number, turn: EyeTurn = LEVEL): void {
  const at = { x: 0, y: 1, z: 0 };
  placeEye(camera, { x: -3 * Math.sin(yaw), y: 1.6, z: -3 * Math.cos(yaw) }, at, turn);
  camera.getViewMatrix(true); // drawn, as every frame is
}

describe("the fight's camera stays level", () => {
  const camera = () => new UniversalCamera("camera", new Vector3(0, 4, -16), new Scene(new NullEngine()));

  test("walking round the target, looking down at it, never rolls the picture", () => {
    const cam = camera();
    for (let yaw = 0; yaw < 2 * Math.PI; yaw += 10 * DEG) {
      circle(cam, yaw);
      assert.ok(Math.abs(rollOf(cam)) < 1e-6, `level at yaw ${(yaw / DEG).toFixed(0)}°, rolled ${rollOf(cam) / DEG}°`);
    }
  });

  test("a shake's yaw and pitch never roll the picture either", () => {
    const cam = camera();
    for (let i = 0; i < 40; i++) {
      circle(cam, i * 9 * DEG, { pitchRad: Math.sin(i) * DEG, yawRad: Math.cos(i * 1.7) * DEG });
      assert.ok(Math.abs(rollOf(cam)) < 1e-6, `frame ${i} rolled ${rollOf(cam) / DEG}°`);
    }
  });
});

describe("a view that isn't a place", () => {
  test("is never handed to the camera: one NaN would leave it NaN, the arena white, for good", () => {
    const cam = new UniversalCamera("camera", new Vector3(0, 4, -16), new Scene(new NullEngine()));
    circle(cam, 0.3);
    const before = cam.position.clone();
    placeEye(cam, { x: NaN, y: NaN, z: NaN }, { x: 0, y: 1, z: 0 }, LEVEL);
    placeEye(cam, { x: 0, y: 1.6, z: -3 }, { x: NaN, y: 1, z: 0 }, LEVEL);
    placeEye(cam, { x: 0, y: 1.6, z: -3 }, { x: 0, y: 1, z: 0 }, { pitchRad: NaN, yawRad: 0 });
    assert.ok(cam.position.equals(before), `kept where it was: ${cam.position}`);
    circle(cam, 1.1);
    assert.ok(cam.getViewMatrix(true).m.every(Number.isFinite), "the next good view draws");
    assert.ok(Math.abs(rollOf(cam)) < 1e-6, "and level");
  });
});

describe("the turn on top of the view", () => {
  test("is the hit's kick and the shake; a stun never tips the view, your body shows it", () => {
    const shake = { pitchRad: 0.01, yawRad: -0.02 };
    assert.deepEqual(eyeTurn(0.03, shake), { pitchRad: 0.03 + shake.pitchRad, yawRad: shake.yawRad });
  });
});
