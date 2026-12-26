import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { Scene } from "@babylonjs/core/scene.js";
import { inDepth } from "../../../src/visuals/post/depth.js";

const scene = new Scene(new NullEngine());
const mesh = (name: string) => {
  const m = new Mesh(name, scene);
  m.material = new StandardMaterial("plain", scene);
  return m;
};

describe("the atmosphere's depth", () => {
  test("holds the far land with the near: left out it took the sky's light, and a low sun's haze ended in a hard line", () => {
    assert.ok(inDepth(mesh("far-64,-128")));
    assert.ok(inDepth(mesh("ground-0,0")));
  });
  test("leaves out the grass, the far trees and the hills round the horizon", () => {
    for (const name of ["grass-0,0", "far-trees-64,-128", "far-trees-arena", "far-range", "props-0,0", "rock-coarse"]) {
      assert.ok(!inDepth(mesh(name)), name);
    }
  });
});
