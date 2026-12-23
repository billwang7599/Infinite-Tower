import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { sink, wetness } from "../../../src/visuals/water/shore.js";

// Water fills x < 0 (a straight bank along x = 0), or only the quarter x < 0, z < 0 (a corner).
const half = (x: number) => x < 0;
const quarter = (x: number, z: number) => x < 0 && z < 0;

describe("how wet the ground is, blurred over the tiles round it", () => {
  test("a straight bank: dry land, open water, and half on the edge itself", () => {
    assert.equal(wetness(half, 2.5, 0.5), 0);
    assert.equal(wetness(half, -2.5, 0.5), 1);
    assert.ok(Math.abs(wetness(half, 0, 0.5) - 0.5) < 1e-9);
  });

  test("a corner rounds: water's own corner goes dry-ish, the land's inside one wet-ish", () => {
    assert.ok(Math.abs(wetness(quarter, 0, 0) - 0.25) < 1e-9);
    const notch = (x: number, z: number) => !(x >= 0 && z >= 0);
    assert.ok(Math.abs(wetness(notch, 0, 0) - 0.75) < 1e-9);
  });

  test("it changes smoothly, with no step anywhere along the bank", () => {
    let last = wetness(quarter, -1, -1);
    for (let k = 1; k <= 40; k++) {
      const w = wetness(quarter, -1 + k * 0.05, -1 + k * 0.05);
      assert.ok(Math.abs(w - last) <= 0.15 + 1e-9, `jump at ${k}`);
      last = w;
    }
  });
});

describe("how far the ground sinks toward the bed", () => {
  test("none on dry land, all of it at a water tile's edge, half at its corner (a quarter wet)", () => {
    assert.equal(sink(0), 0);
    assert.equal(sink(0.5), 1);
    assert.equal(sink(1), 1);
    assert.ok(Math.abs(sink(0.25) - 0.5) < 1e-9);
  });
});
