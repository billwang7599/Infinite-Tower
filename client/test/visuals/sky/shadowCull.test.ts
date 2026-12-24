import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { shadesView, type Side } from "../../../src/visuals/sky/shadowCull.js";

// A view looking along +z from the origin, taking in all that lies past z = 0 and left of x = 10.
const view: Side[] = [{ normal: { x: 0, y: 0, z: 1 }, d: 0 }, { normal: { x: -1, y: 0, z: 0 }, d: 10 }];
const noon = { x: 0, y: 1, z: 0 }, behind = { x: 0, y: 0.6, z: -0.8 }, ahead = { x: 0, y: 0.6, z: 0.8 };

describe("which casters the sun's shadow map draws", () => {
  test("those in view, always", () => {
    for (const light of [noon, behind, ahead]) assert.ok(shadesView(view, { x: 0, y: 2, z: 5 }, 2, light));
  });

  test("one behind the camera only while its shadow falls into the view", () => {
    const tree = { x: 0, y: 3, z: -5 };
    assert.ok(shadesView(view, tree, 2, behind), "the sun behind you throws it ahead");
    assert.ok(!shadesView(view, tree, 2, ahead), "the sun ahead throws it further back");
    assert.ok(!shadesView(view, tree, 2, noon));
  });

  test("a low sun's long shadows reach in from far off, the ground's far side excepted", () => {
    const low = { x: 0, y: 0.1, z: -0.995 };
    assert.ok(shadesView(view, { x: 0, y: 3, z: -30 }, 2, low));
    assert.ok(!shadesView(view, { x: 0, y: 3, z: -120 }, 2, low));
  });
});
