import assert from "node:assert/strict";
import { test } from "node:test";
import { arenaDetail } from "../../../src/visuals/trees/arenaTrees.js";

const FROM = { mid: 29, far: 56 };
const at = (x: number, name: "tree-oak-a" | "tree-log" = "tree-oak-a") => arenaDetail({ name, spot: { x, z: 0, scale: 1, yaw: 0 } }, FROM);

test("a tree round a fight is finer the nearer the ring it stands, and one with no picture stays a shape", () => {
  assert.deepEqual([at(20), at(-40), at(70)], ["full", "mid", "far"]);
  assert.equal(at(70, "tree-log"), "mid");
});
