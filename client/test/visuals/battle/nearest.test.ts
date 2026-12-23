import assert from "node:assert/strict";
import { test } from "node:test";
import { MeshBuilder, NullEngine, Scene } from "@babylonjs/core";
import { toSurface, toTriangle2 } from "../../../src/visuals/battle/nearest.js";

const tri = [0, 0, 0, 1, 0, 0, 0, 1, 0];
test("a point's distance to a triangle: over its face, past an edge, past a corner, and a degenerate one", () => {
  assert.equal(toTriangle2({ x: 0.2, y: 0.2, z: 0.5 }, tri), 0.25);
  assert.ok(Math.abs(toTriangle2({ x: 0.5, y: -1, z: 0 }, tri) - 1) < 1e-12);
  assert.ok(Math.abs(toTriangle2({ x: 2, y: 0, z: 0 }, tri) - 1) < 1e-12);
  assert.ok(Math.abs(toTriangle2({ x: 0, y: 0, z: 2 }, [0, 0, 0, 0, 0, 0, 0, 0, 0]) - 4) < 1e-12);
});

test("a point's distance to a moved, turned mesh's surface", () => {
  const scene = new Scene(new NullEngine()), box = MeshBuilder.CreateBox("b", { size: 0.2 }, scene);
  box.position.set(1, 2, 3);
  box.rotation.y = Math.PI / 4;
  box.computeWorldMatrix(true);
  assert.ok(Math.abs(toSurface({ x: 1, y: 2.5, z: 3 }, box)! - 0.4) < 1e-6);
  assert.ok(Math.abs(toSurface({ x: 1, y: 2, z: 3 }, box)! - 0.1) < 1e-6, "from inside, to the nearest face");
  scene.dispose();
});
