import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { countSeen, eyeToRect, goneBy } from "../../../../src/visuals/overworld/plants/thinning.js";

const REACH = { from: 5, to: 20, curve: 1 };

describe("grass thinning with distance", () => {
  test("every plant is still there up close, and all are gone by the reach", () => {
    for (const rank of [0, 0.3, 0.7, 0.999]) {
      const gone = goneBy(rank, REACH);
      assert.ok(gone >= REACH.from && gone <= REACH.to, `${rank}: ${gone}`);
    }
  });

  test("fewer are drawn the further off, one by one, never all at once", () => {
    const gone = Float32Array.from({ length: 1000 }, (_, i) => goneBy(i / 1000, REACH)).sort().reverse();
    let last = countSeen(gone, 0);
    assert.equal(last, 1000);
    for (let d = 0.5; d <= 21; d += 0.5) {
      const n = countSeen(gone, d);
      assert.ok(n <= last && last - n < 120, `${last} to ${n} at ${d}`);
      last = n;
    }
    assert.equal(last, 0);
  });

  test("a patch is as near as its nearest corner, and height counts", () => {
    const r = { x: 0, z: 0, w: 16, h: 16 };
    assert.equal(eyeToRect({ x: 8, y: 0, z: 8 }, r), 0);
    assert.equal(eyeToRect({ x: -3, y: 4, z: 8 }, r), 5);
  });
});
