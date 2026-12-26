import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { hullNormals } from "../../../src/visuals/toon/hull.js";

const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;

describe("the outline hull's normals", () => {
  test("corners split between faces (a box's) share one normal, so the hull has no gaps", () => {
    // One corner of a box, at (1, 1, 1), on its three faces.
    const positions = [1, 1, 1, 1, 1, 1, 1, 1, 1];
    const normals = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    const out = hullNormals(positions, normals);
    const k = 1 / Math.sqrt(3);
    for (let v = 0; v < 3; v++) {
      assert.ok(near(out[v * 3]!, k) && near(out[v * 3 + 1]!, k) && near(out[v * 3 + 2]!, k));
    }
  });

  test("a smooth mesh keeps its normals", () => {
    const positions = [0, 0, 0, 1, 0, 0];
    const normals = [0, 1, 0, 0.6, 0.8, 0];
    assert.deepEqual([...hullNormals(positions, normals)].map((x) => Math.round(x * 1e6) / 1e6), normals);
  });

  test("points within a hair of each other count as one", () => {
    const out = hullNormals([0, 0, 0, 1e-7, 0, 0], [1, 0, 0, 0, 1, 0]);
    assert.ok(near(out[0]!, out[3]!) && near(out[1]!, out[4]!));
  });

  test("opposite normals at one point (a thin double-sided sheet) don't cancel to nothing", () => {
    const out = hullNormals([0, 0, 0, 0, 0, 0], [0, 0, 1, 0, 0, -1]);
    assert.deepEqual([out[2], out[5]], [1, -1]);
  });
});
