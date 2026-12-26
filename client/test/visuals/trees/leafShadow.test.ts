import assert from "node:assert/strict";
import { test } from "node:test";
import { lightFragment } from "@babylonjs/core/Shaders/ShadersInclude/lightFragment.js";
import { LEAF_SHADOW } from "../../../src/visuals/trees/treeShader.js";

test("leaves take the soft shadow's fewest samples, in calls that stay whole", () => {
  const plain = lightFragment.shader.replaceAll("{X}", "0"), calls = /computeShadowWithPCSS(\d+)\(vPositionFromLight0,/g;
  assert.deepEqual([...plain.matchAll(calls)].map((m) => m[1]), ["16", "32", "64"], "Babylon's soft shadow calls changed");
  // Babylon ends what a plugin puts in with a line break.
  const drawn = plain.replace(new RegExp(LEAF_SHADOW[0].slice(1), "g"), `${LEAF_SHADOW[1]}\n`);
  assert.deepEqual([...drawn.replaceAll("(\n", "(").matchAll(calls)].map((m) => m[1]), ["16", "16", "16"]);
});
