import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { MAX_WADERS, Waders } from "../../../src/visuals/water/waders.js";
import { WATER_TIERS } from "../../../src/visuals/water/tiers.js";

describe("the waders the water ripples round", () => {
  test("keeps only the nearest to the eye, at most the shader's slots", () => {
    const w = new Waders();
    const many = Array.from({ length: MAX_WADERS + 5 }, (_, i) => ({ id: i, x: i, z: 0 }));
    w.update(many, { x: 0, z: 0 }, 0.1);
    const kept = Array.from({ length: MAX_WADERS }, (_, i) => w.data[i * 4]);
    assert.deepEqual(kept, Array.from({ length: MAX_WADERS }, (_, i) => i));
  });

  test("one standing still has no wake; one walking has a wake that eases in and out", () => {
    const w = new Waders();
    w.update([{ id: 1, x: 0, z: 0 }], { x: 0, z: 0 }, 0.1);
    w.update([{ id: 1, x: 0, z: 0 }], { x: 0, z: 0 }, 0.1);
    assert.equal(w.data[2], 0);
    for (let i = 1; i <= 10; i++) w.update([{ id: 1, x: i * 0.4, z: 0 }], { x: 0, z: 0 }, 0.1);
    const moving = w.data[2]!;
    assert.ok(moving > 0.9, `wake ${moving}`);
    w.update([{ id: 1, x: 4, z: 0 }], { x: 0, z: 0 }, 0.1);
    assert.ok(w.data[2]! < moving && w.data[2]! > 0, "eases out");
  });

  test("an empty slot has no strength, so the shader skips it", () => {
    const w = new Waders();
    w.update([], { x: 0, z: 0 }, 0.1);
    assert.equal(w.count, 0);
    for (let i = 0; i < MAX_WADERS; i++) assert.equal(w.data[i * 4 + 3], 0);
  });

  test("stepping the frame allocates nothing new", () => {
    const w = new Waders(), data = w.data;
    w.update([{ id: 1, x: 0, z: 0 }], { x: 0, z: 0 }, 0.1);
    assert.equal(w.data, data);
  });
});

describe("the water's tiers", () => {
  test("low adds nothing to today's water; each tier up keeps what the one below has", () => {
    assert.equal(WATER_TIERS.low.detail, false);
    assert.equal(WATER_TIERS.low.reflectM, 0);
    const order = ["low", "medium", "high", "ultra"] as const;
    for (let i = 1; i < order.length; i++) {
      assert.ok(Number(WATER_TIERS[order[i]!].detail) >= Number(WATER_TIERS[order[i - 1]!].detail));
      assert.ok(WATER_TIERS[order[i]!].reflectM >= WATER_TIERS[order[i - 1]!].reflectM);
    }
    // No tier draws the scene a second time (a planar mirror measured several ms): the scene is reflected only by a
    // short march through the frame already drawn, and only on high and up.
    for (const name of order) assert.deepEqual(Object.keys(WATER_TIERS[name]), ["detail", "reflectM"]);
    assert.equal(WATER_TIERS.medium.reflectM, 0);
  });
});
