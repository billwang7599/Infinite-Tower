import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Scene, StandardMaterial } from "@babylonjs/core";
import { farTreeShape, farTreesMesh } from "../../../src/visuals/trees/farTrees.js";

const oak = (x: number, z: number, yaw = 1) => ({ name: "tree-oak-a" as const, spot: { x, y: 2, z, scale: 0.5, yaw } });

describe("far trees", () => {
  test("are two triangles each, all four corners at the tree's root, for the shader to turn to the eye", () => {
    const s = farTreeShape([oak(3, 4), oak(-8, 1)]);
    assert.equal(s.indices.length, 12);
    assert.deepEqual(s.positions.slice(0, 12), [3, 2, 4, 3, 2, 4, 3, 2, 4, 3, 2, 4]);
    assert.ok(s.uvs.every((u) => u > 0 && u < 1));
  });

  test("some are the other way round, and what has no picture is left out", () => {
    assert.notDeepEqual(farTreeShape([oak(0, 0, 1)]).uvs, farTreeShape([oak(0, 0, 4)]).uvs);
    assert.equal(farTreeShape([{ ...oak(0, 0), name: "tree-stump" }]).indices.length, 0);
  });

  test("a stretch of them is as big as its pictures, not its roots, so it isn't dropped at the view's edge", () => {
    const scene = new Scene(new NullEngine()), material = new StandardMaterial("trees", scene);
    assert.equal(farTreesMesh(scene, "none", material, []), null);
    const { minimumWorld: lo, maximumWorld: hi } = farTreesMesh(scene, "far", material, [oak(3, 4)])!.getBoundingInfo().boundingBox;
    assert.ok(lo.x < 2 && hi.x > 4 && hi.y > 5, `${lo} ${hi}`);
    scene.dispose();
  });
});
