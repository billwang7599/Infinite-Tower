import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Scene } from "@babylonjs/core";
import type { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline.js";
import { antialias } from "../../../src/visuals/post/antialias.js";
import { quality, type QualityTier } from "../../../src/visuals/quality.js";

describe("edge smoothing", () => {
  test("follows the tier while its scene lives, and lets go of the pipeline once the scene is disposed", () => {
    const scene = new Scene(new NullEngine());
    const pipeline = { samples: 1, fxaaEnabled: false, scene } as unknown as DefaultRenderingPipeline;
    let asked = 0;
    const tier = (): QualityTier => { asked++; return quality.tier(); };
    quality.choose("high");
    antialias(pipeline, tier);
    assert.equal(pipeline.samples, 4);
    quality.choose("low");
    assert.equal(pipeline.fxaaEnabled, true, "a tier change reaches a live scene's pipeline");

    scene.dispose();
    asked = 0;
    quality.choose("high");
    assert.equal(asked, 0, "a finished fight's pipeline isn't touched on the next tier change");
    assert.equal(pipeline.fxaaEnabled, true);
  });
});
