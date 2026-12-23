import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Scene, UniversalCamera, Vector3 } from "@babylonjs/core";
import { followStun, noStun } from "../../../src/modes/battle/stun.js";
import { eyeTurn, placeEye, type EyeTurn } from "../../../src/visuals/battle/eye.js";

const DEG = Math.PI / 180;
const LEVEL: EyeTurn = { pitchRad: 0, yawRad: 0, rollRad: 0 };

/** How far the drawn picture is turned off level about the way it looks (radians), the right side raised. */
function rollOf(camera: UniversalCamera): number {
  const world = camera.getViewMatrix().clone().invert();
  const right = Vector3.TransformNormal(Vector3.Right(), world), up = Vector3.TransformNormal(Vector3.Up(), world);
  return Math.atan2(right.y, up.y);
}

/** Circling a target 3 m away, the eye 0.6 m above it (looking down, as first person does), at `yaw`. */
function circle(camera: UniversalCamera, yaw: number, turn: EyeTurn = LEVEL): void {
  const at = { x: 0, y: 1, z: 0 };
  placeEye(camera, { x: -3 * Math.sin(yaw), y: 1.6, z: -3 * Math.cos(yaw) }, at, turn);
  camera.getViewMatrix(true); // drawn, as every frame is
}

describe("the fight's camera stays level: the only roll is a deliberate one, and it ends at exactly level", () => {
  const camera = () => new UniversalCamera("camera", new Vector3(0, 4, -16), new Scene(new NullEngine()));

  test("walking round the target, looking down at it, never rolls the picture", () => {
    const cam = camera();
    for (let yaw = 0; yaw < 2 * Math.PI; yaw += 10 * DEG) {
      circle(cam, yaw);
      assert.ok(Math.abs(rollOf(cam)) < 1e-6, `level at yaw ${(yaw / DEG).toFixed(0)}°, rolled ${rollOf(cam) / DEG}°`);
    }
  });

  test("a stun's wobble rolls the picture by just its roll while it lasts", () => {
    const cam = camera();
    circle(cam, 0.4, { pitchRad: 1.5 * DEG, yawRad: 0, rollRad: 3 * DEG });
    assert.ok(Math.abs(rollOf(cam) - 3 * DEG) < 1e-3, `rolled ${rollOf(cam) / DEG}°`);
  });

  test("after a stun's wobble ends, turning round the target never rolls the picture (it was left slanted)", () => {
    const cam = camera();
    circle(cam, 0);
    for (let i = 1; i <= 10; i++) circle(cam, 0, { pitchRad: 0.5 * DEG, yawRad: 0.2 * DEG, rollRad: 0.3 * DEG * i });
    circle(cam, 0);
    for (let yaw = 0; yaw <= Math.PI; yaw += 15 * DEG) {
      circle(cam, yaw);
      assert.ok(Math.abs(rollOf(cam)) < 1e-6, `level at yaw ${(yaw / DEG).toFixed(0)}°, rolled ${rollOf(cam) / DEG}°`);
    }
  });

  test("a shake's yaw and pitch never roll the picture either", () => {
    const cam = camera();
    for (let i = 0; i < 40; i++) {
      circle(cam, i * 9 * DEG, { pitchRad: Math.sin(i) * DEG, yawRad: Math.cos(i * 1.7) * DEG, rollRad: 0 });
      assert.ok(Math.abs(rollOf(cam)) < 1e-6, `frame ${i} rolled ${rollOf(cam) / DEG}°`);
    }
  });

  test("a real stun, felt while circling, rolls only while it lasts and leaves the picture level after", () => {
    const cam = camera(), stun = noStun(), dt = 1 / 60;
    let hitstun = 0.6, yaw = 0;
    for (let frame = 0; frame < 120; frame++, yaw += 2 * DEG) {
      followStun(stun, hitstun, dt);
      hitstun = Math.max(0, hitstun - dt);
      circle(cam, yaw, { pitchRad: stun.pitchRad, yawRad: 0, rollRad: stun.rollRad });
      assert.ok(Math.abs(rollOf(cam) - stun.rollRad) < 1e-3, `frame ${frame}: rolled ${rollOf(cam) / DEG}°`);
    }
    assert.equal(Math.abs(stun.rollRad), 0, "the stun is over");
    for (let i = 0; i < 36; i++, yaw += 10 * DEG) {
      circle(cam, yaw);
      assert.ok(Math.abs(rollOf(cam)) < 1e-6, `after the stun, rolled ${rollOf(cam) / DEG}°`);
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
    placeEye(cam, { x: 0, y: 1.6, z: -3 }, { x: 0, y: 1, z: 0 }, { pitchRad: NaN, yawRad: 0, rollRad: 0 });
    assert.ok(cam.position.equals(before), `kept where it was: ${cam.position}`);
    circle(cam, 1.1);
    assert.ok(cam.getViewMatrix(true).m.every(Number.isFinite), "the next good view draws");
    assert.ok(Math.abs(rollOf(cam)) < 1e-6, "and level");
  });
});

describe("the turn on top of the view", () => {
  const dazed = () => {
    const stun = noStun();
    followStun(stun, 0.8, 0);
    followStun(stun, 0.6, 0.2);
    return stun;
  };
  const shake = { pitchRad: 0.01, yawRad: -0.02 };

  test("in first person a stun rolls and tips the view, on top of the hit's kick and the shake", () => {
    const stun = dazed(), turn = eyeTurn(stun, 0.03, shake, true);
    assert.ok(stun.rollRad !== 0, "the stun rolls");
    assert.equal(turn.rollRad, stun.rollRad);
    assert.equal(turn.pitchRad, stun.pitchRad + 0.03 + shake.pitchRad);
    assert.equal(turn.yawRad, shake.yawRad);
  });

  test("from behind you, your body shows the stun: the view never rolls, only the kick and shake move it", () => {
    const turn = eyeTurn(dazed(), 0.03, shake, false);
    assert.deepEqual(turn, { pitchRad: 0.03 + shake.pitchRad, yawRad: shake.yawRad, rollRad: 0 });
  });
});
