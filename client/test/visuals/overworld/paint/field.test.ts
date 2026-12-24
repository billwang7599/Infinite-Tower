import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { noiseAt, PERIOD } from "../../../../src/visuals/overworld/paint/field.js";

describe("the painting noise", () => {
  test("repeats every PERIOD both ways, on either side of zero", () => {
    for (const [x, y] of [[0.3, 0.7], [-5.21, 3.9], [-40.07, -33.3], [71.5, -0.01]] as const) {
      for (const [dx, dy] of [[PERIOD, 0], [0, PERIOD], [-PERIOD, -PERIOD], [3 * PERIOD, -2 * PERIOD]] as const) {
        assert.ok(Math.abs(noiseAt(x + dx, y + dy) - noiseAt(x, y)) < 1e-6, `${x},${y} by ${dx},${dy}`);
      }
    }
  });

  test("is smooth across a wrap of its table, in 0..1", () => {
    for (let x = -0.05; x <= 0.05; x += 0.001) {
      const v = noiseAt(x, 2.5);
      assert.ok(v >= 0 && v <= 1);
      assert.ok(Math.abs(noiseAt(x + 0.001, 2.5) - v) < 0.01, `${x}`);
    }
  });
});
