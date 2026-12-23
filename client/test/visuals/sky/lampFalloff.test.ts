import assert from "node:assert/strict";
import { test } from "node:test";
import { ShaderStore } from "@babylonjs/core/Engines/shaderStore.js";
import { POOL, poolFalloff } from "../../../src/visuals/sky/lampFalloff.js";

test("a lamp's pool: a bright heart, falling fast then softly to nothing at its range", () => {
  assert.equal(poolFalloff(0), POOL.heart);
  assert.equal(poolFalloff(1), 0);
  let last = Infinity;
  for (let x = 0; x <= 1.0001; x += 0.05) {
    assert.ok(poolFalloff(x) <= last);
    last = poolFalloff(x);
  }
  // Brighter than the straight fade near the flame, darker toward the rim.
  assert.ok(poolFalloff(0.15) > 1 - 0.15);
  assert.ok(poolFalloff(0.85) < 1 - 0.85);
});

test("the patch is in Babylon's lighting shader", () => {
  assert.match(ShaderStore.IncludesShadersStore["lightsFragmentFunctions"]!, /poolX/);
});
