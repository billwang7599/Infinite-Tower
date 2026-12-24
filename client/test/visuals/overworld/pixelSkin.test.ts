import assert from "node:assert/strict";
import { test } from "node:test";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Scene } from "@babylonjs/core/scene.js";
import { crownInPaint } from "../../../src/visuals/overworld/crowns.js";
import { pixelSkinIn } from "../../../src/visuals/overworld/pixelSkin.js";

const PARTS = ["oak-leaves", "oak-bark", "rock-stone", "rock-moss"];

test("every skinned part takes its pixels, and other looks can still be added after", () => {
  const scene = new Scene(new NullEngine());
  for (const name of PARTS) {
    const material = new StandardMaterial(name, scene);
    pixelSkinIn(material);
    assert.ok(material.pluginManager?.getPlugin("PixelSkin"), name);
    // Babylon asks every plugin on the material for its code again here: a fight's cel look does the same.
    assert.doesNotThrow(() => crownInPaint(material), name);
  }
});

test("each part's shader is cut to its own pixels", () => {
  const scene = new Scene(new NullEngine());
  const codeOf = (name: string) => {
    const material = new StandardMaterial(name, scene);
    pixelSkinIn(material);
    return material.pluginManager!.getPlugin("PixelSkin")!.getCustomCode("fragment")!["CUSTOM_FRAGMENT_UPDATE_DIFFUSE"]!;
  };
  assert.notEqual(codeOf("oak-bark"), codeOf("oak-leaves"));
});
