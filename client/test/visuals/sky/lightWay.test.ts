import "../../../src/visuals/babylonSideEffects.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { lightWayAt } from "../../../src/visuals/sky/lightWay.js";

const at = { x: 0, y: 0, z: 0 }, down = { x: 0, y: -1, z: 0 };

test("under the sky alone, light has no way", () => {
  assert.equal(lightWayAt(at, { skyBrightness: 1, direct: { toLight: down, brightness: 0 }, lamps: [] }, new Vector3()).length(), 0);
});

test("a sun as bright as the sky gives half a way toward it, and none once it has set", () => {
  const sun = { x: 1, y: 0.001, z: 0 }, way = lightWayAt(at, { skyBrightness: 1, direct: { toLight: sun, brightness: 1 }, lamps: [] }, new Vector3());
  assert.ok(Math.abs(way.x - 0.5) < 1e-3);
  assert.equal(lightWayAt(at, { skyBrightness: 1, direct: { toLight: { x: 1, y: -0.1, z: 0 }, brightness: 1 }, lamps: [] }, new Vector3()).length(), 0);
});

test("by a fire the light comes from the fire, more the nearer it is", () => {
  const fire = (x: number) => lightWayAt(at, { skyBrightness: 0.2, direct: { toLight: down, brightness: 0 }, lamps: [{ at: { x, y: 0, z: 0 }, brightness: 1, rangeM: 8 }] }, new Vector3()).x;
  assert.ok(fire(1) > fire(5) && fire(5) > 0 && fire(-1) < 0);
  assert.equal(fire(9), 0);
});
