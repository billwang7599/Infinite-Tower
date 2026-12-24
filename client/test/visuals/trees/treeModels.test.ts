import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Scene } from "@babylonjs/core";
import { TREES } from "../../../src/visuals/trees/treeCatalog.js";
import { loadTrees } from "../../../src/visuals/trees/treeModels.js";
import { treeOf } from "../../fixtures/trees.js";

const triangles = (m: { getTotalIndices(): number } | null) => (m ? m.getTotalIndices() / 3 : 0);

describe("a tree's shapes", () => {
  test("each stands on the ground, taller than a man, its middle detail a fraction of its full one", async () => {
    const scene = new Scene(new NullEngine());
    for (const name of TREES) {
      const { full, mid, size } = await treeOf(scene, name);
      const lying = /stump|log/.test(name), whole = triangles(full.bark) + triangles(full.leaves), less = triangles(mid.bark) + triangles(mid.leaves);
      // The great oak stands alone, by one fight.
      assert.ok(whole < (name === "tree-oak-great" ? 15_000 : 12_000), `${name}: ${whole} triangles`);
      assert.ok(less < whole * 0.7, `${name}: ${less} of ${whole}`);
      assert.ok(lying || size.heightM > 3, `${name}: ${size.heightM} m`);
      const { minimum } = full.bark.getBoundingInfo().boundingBox;
      assert.ok(minimum.y <= 0.02 && minimum.y > -1, `${name}'s foot at ${minimum.y}`);
      assert.equal(!full.leaves, !mid.leaves, name);
      for (const m of [full.bark, full.leaves, mid.bark, mid.leaves]) {
        if (!m) continue;
        assert.ok(m.isVerticesDataPresent("uv") && m.isVerticesDataPresent("color"), `${name}: ${m.name}`);
        assert.equal(m.hasVertexAlpha, false, "its colours' alpha is its looseness in the wind");
        assert.ok(!scene.meshes.includes(m), "drawn by itself");
      }
    }
    scene.dispose();
  });

  test("one that fails or comes too late is left out, and the rest go on", async () => {
    const scene = new Scene(new NullEngine()), oak = await treeOf(scene, "tree-oak-a");
    const got = await loadTrees(scene, 20, (_, name) =>
      name === "tree-pine-a" ? Promise.reject(new Error("gone")) : name === "tree-fir-a" ? new Promise(() => {}) : Promise.resolve(oak));
    assert.equal(got.size, TREES.length - 2);
    scene.dispose();
  });
});
