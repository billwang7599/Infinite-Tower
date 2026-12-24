import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { sampleTiling, tilingNoise2d, tilingPuffs3d } from "../../../src/visuals/sky/noise.js";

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

  test("the puffs' block tiles every way, and fills its range", () => {
    const n = 24, block = tilingPuffs3d(n, 3, 2, 3), at = (x: number, y: number, z: number) => block[(z * n + y) * n + x]!;
    assert.equal(block.length, n * n * n);
    assert.equal(Math.min(...block), 0);
    assert.equal(Math.max(...block), 255);
    // No step across the seam is bigger than the biggest step inside.
    let inside = 0, seam = 0;
    for (let a = 0; a < n; a++) {
      for (let b = 0; b < n; b++) {
        for (let c = 1; c < n; c++) {
          inside = Math.max(inside, Math.abs(at(c, a, b) - at(c - 1, a, b)), Math.abs(at(a, c, b) - at(a, c - 1, b)),
            Math.abs(at(a, b, c) - at(a, b, c - 1)));
        }
        seam = Math.max(seam, Math.abs(at(0, a, b) - at(n - 1, a, b)), Math.abs(at(a, 0, b) - at(a, n - 1, b)),
          Math.abs(at(a, b, 0) - at(a, b, n - 1)));
      }
    }
    assert.ok(seam <= inside * 1.1, `seam ${seam}, inside ${inside}`);
  });
});
