import assert from "node:assert/strict";
import { test } from "node:test";
import { pixelSkinOf } from "../../../src/visuals/overworld/pixelSkinLook.js";

test("leaves, bark, stone and moss each get pixels of their own", () => {
  const leaves = pixelSkinOf("oak-leaves"), needles = pixelSkinOf("pine-needles");
  const bark = pixelSkinOf("oak-bark"), stone = pixelSkinOf("rock-stone"), moss = pixelSkinOf("rock-moss");
  assert.ok(leaves && bark && stone && moss);
  assert.equal(needles, leaves);
  assert.ok(bark.grain > 1, "bark runs in grain up the trunk");
  assert.notEqual(stone, leaves);
});

test("metals, glows and coal stay plain", () => {
  for (const name of ["forge-glow", "forge-coal", "anvil-iron", "something"]) assert.equal(pixelSkinOf(name), null);
});

test("tones stay gentle, so a part keeps its colour", () => {
  for (const name of ["oak-leaves", "oak-bark", "rock-stone", "rock-moss", "forge-brick"]) {
    const s = pixelSkinOf(name)!;
    assert.ok(s.depth > 0 && s.depth * 2.6 < 0.5, name);
  }
});
