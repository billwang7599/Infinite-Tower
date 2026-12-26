import assert from "node:assert/strict";
import { test } from "node:test";
import { grownZ, TUSKER_SIZE } from "../../../../src/visuals/enemies/old-tusker/animation.js";
import { BOAR_MUZZLE } from "../../../../src/visuals/enemies/wild-boar/model.js";

test("grown, its snout still ends where a boar's would, so it never pokes through whoever it stands against", () => {
  for (const z of [0, -0.6, 0.25]) {
    assert.ok(Math.abs(TUSKER_SIZE * (grownZ(z) + BOAR_MUZZLE.tipZ) - (z + BOAR_MUZZLE.tipZ)) < 1e-9);
  }
});
