import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { chipsAt, scattered } from "../../../src/visuals/overworld/scatter.js";
import type { Prop, PropKind } from "../../../src/visuals/overworld/scenery.js";

const lawn = (kind: PropKind, step: number): Prop[] => {
  const out: Prop[] = [];
  for (let x = 0; x < 48; x++) for (let z = 0; z < 48; z++) for (let i = 0; i < step; i++) {
    out.push({ kind, x: x + (i + 0.5) / step, y: 0, z: z + 0.25, scale: 1 });
  }
  return out;
};

describe("the smooth look's small pictures on the ground", () => {
  test("stone chips gather in a few clusters of every size, most of the floor bare", () => {
    const left = scattered(lawn("chips", 3)), tiles = new Set(left.map((p) => `${Math.floor(p.x)},${Math.floor(p.z)}`));
    assert.ok(tiles.size < 0.25 * 48 * 48 && tiles.size > 0.03 * 48 * 48, `${tiles.size} tiles with chips`);
    assert.ok(left.length / tiles.size > 1.2, "they lie together");
    const sizes = left.map((p) => p.scale);
    assert.ok(Math.max(...sizes) > 1.7 * Math.min(...sizes));
    for (const p of left) assert.ok(chipsAt(p.x, p.z) > 0);
  });

  test("clumps of flowers don't line up or match, and each stays on its own tile", () => {
    const before = lawn("flowers", 2), after = scattered(before);
    assert.equal(after.length, before.length);
    after.forEach((p, i) => assert.equal(Math.floor(p.z), Math.floor(before[i]!.z)));
    const apart = after.slice(1).filter((p, i) => Math.abs(p.z - after[i]!.z) % 1 > 0.08).length / after.length;
    assert.ok(apart > 0.7, `${apart.toFixed(2)} of neighbours off each other's line`);
  });

  test("a chunk built again draws the same, and everything else is left alone", () => {
    assert.deepEqual(scattered(lawn("chips", 2)), scattered(lawn("chips", 2)));
    const tufts = lawn("tuft", 1);
    assert.deepEqual(scattered(tufts), tufts);
  });
});
