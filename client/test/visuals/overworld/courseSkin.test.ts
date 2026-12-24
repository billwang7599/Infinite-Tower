import assert from "node:assert/strict";
import { test } from "node:test";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Scene } from "@babylonjs/core/scene.js";
import { courseSkinIn } from "../../../src/visuals/overworld/courseSkin.js";

test("the smithy's brick, stone and boards take painted courses, each its own; its metal and everything else stay plain", () => {
  const scene = new Scene(new NullEngine());
  const codeOf = (name: string) => {
    const material = new StandardMaterial(name, scene);
    courseSkinIn(material);
    courseSkinIn(material);
    return material.pluginManager?.getPlugin("CourseSkin")?.getCustomCode("fragment")?.["CUSTOM_FRAGMENT_UPDATE_DIFFUSE"] ?? null;
  };
  const laid = ["forge-brick", "forge-stone", "forge-wood"].map(codeOf);
  assert.ok(laid.every(Boolean));
  assert.equal(new Set(laid).size, 3);
  for (const name of ["forge-iron", "forge-leather", "rock-stone"]) assert.equal(codeOf(name), null, name);
});
