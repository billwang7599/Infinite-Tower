import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { NullEngine, Scene, type Mesh } from "@babylonjs/core";
import { coarsePart, coarseSkin } from "../../../src/visuals/models/coarse.js";
import { modelFrom } from "../../../src/visuals/models/load.js";

const PUBLIC = fileURLToPath(new URL("../../../public/models/", import.meta.url));
const triangles = (parts: Mesh[]) => parts.reduce((n, m) => n + m.getTotalIndices() / 3, 0);

describe("a coarser model", () => {
  test("joins what falls in one cell and drops what shrinks to nothing", () => {
    const skin = coarseSkin({
      positions: [0, 0, 0, 0.1, 0, 0, 10, 0, 0, 10, 10, 0], normals: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], colors: null, indices: [0, 1, 2, 1, 2, 3, 0, 2, 3],
    }, [2, 2, 1]);
    assert.equal(skin.positions.length / 3, 3);
    assert.equal(skin.indices.length, 3, "one of the two that became the same, none of the flat one");
  });

  test("the trees keep their size and stand in a fraction of the triangles", async () => {
    const scene = new Scene(new NullEngine());
    for (const name of ["round-oak-a", "round-birch-a", "round-pine-a"]) {
      const parts = await modelFrom(scene, new Uint8Array(readFileSync(`${PUBLIC}${name}.glb`)));
      const coarse = parts.map((p) => coarsePart(p) ?? p);
      assert.ok(triangles(coarse) < triangles(parts) * 0.45, `${name}: ${triangles(coarse)} of ${triangles(parts)}`);
      parts.forEach((p, i) => {
        const a = p.getBoundingInfo().boundingBox.extendSize, b = coarse[i]!.getBoundingInfo().boundingBox.extendSize;
        assert.ok(b.y > a.y * 0.82 && b.x > a.x * 0.8, `${p.name}: ${b.x}/${a.x}, ${b.y}/${a.y}`);
      });
      for (const m of coarse) assert.ok(!scene.meshes.includes(m));
    }
    scene.dispose();
  });
});
