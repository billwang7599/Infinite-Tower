import assert from "node:assert/strict";
import { test } from "node:test";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera.js";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { BloomEffect } from "@babylonjs/core/PostProcesses/bloomEffect.js";
import { Scene } from "@babylonjs/core/scene.js";
import { bloomFollowsExposure } from "../../../src/visuals/post/bloomExposure.js";

test("bloom is judged at the scene's exposure as it is now, not as it was when the scene was made", () => {
  const scene = new Scene(new NullEngine());
  new FreeCamera("eye", Vector3.Zero(), scene);
  // The real effect, so a Babylon that renames what we set fails here.
  const pipeline = { bloom: new BloomEffect(scene, 0.25, 0.5, 64) };
  const seen = () => (pipeline.bloom as unknown as { _downscale: { _effectWrapper: { _exposure: number } } })._downscale._effectWrapper._exposure;
  bloomFollowsExposure(scene, pipeline);
  for (const exposure of [2.7, 1.1]) {
    scene.imageProcessingConfiguration.exposure = exposure;
    scene.render();
    assert.equal(seen(), exposure);
  }
  pipeline.bloom = new BloomEffect(scene, 0.5, 0.5, 64);
  scene.render();
  assert.equal(seen(), 1.1);
  scene.dispose();
});
