import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { sampleTiling, tilingNoise2d, tilingNoise3d } from "../../../src/visuals/sky/noise.js";

describe("the clouds' noise", () => {
  const size = 64, map = tilingNoise2d(size, 4, 4, 7);

  test("fills its whole range", () => {
    assert.equal(Math.min(...map), 0);
    assert.equal(Math.max(...map), 255);
  });

  test("tiles: the far edge runs on into the near one, no seam", () => {
    for (let y = 0; y < size; y++) assert.ok(Math.abs(map[y * size]! - map[y * size + size - 1]!) < 40);
    for (let u = 0; u < 1; u += 0.01) assert.ok(Math.abs(sampleTiling(map, size, u, 0) - sampleTiling(map, size, u + 1, 3)) < 1e-9);
  });

  test("is the same for every player", () => {
    assert.deepEqual(tilingNoise2d(size, 4, 4, 7), map);
    assert.notDeepEqual(tilingNoise2d(size, 4, 4, 8), map);
  });

  test("the 3D block tiles too", () => {
    const n = 16, block = tilingNoise3d(n, 2, 2, 3);
    assert.equal(block.length, n * n * n);
    for (let z = 0; z < n; z++) {
      for (let y = 0; y < n; y++) assert.ok(Math.abs(block[(z * n + y) * n]! - block[(z * n + y) * n + n - 1]!) < 90);
    }
  });
});
